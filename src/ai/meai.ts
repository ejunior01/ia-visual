/**
 * Simulação de um pipeline de IChatClient do Microsoft.Extensions.AI (MEAI). Fontes (lidas em dezembro de 2026):
 * - Use the IChatClient interface: https://learn.microsoft.com/en-us/dotnet/ai/ichatclient
 * - ChatClientBuilder.Build: "apply the factories in reverse order, so that the first factory added is the outermost"
 *   (https://github.com/dotnet/extensions/blob/main/src/Libraries/Microsoft.Extensions.AI/ChatCompletion/ChatClientBuilder.cs)
 * - FunctionInvokingChatClient: laço de chamadas de função, MaximumIterationsPerRequest = 40, ApprovalRequiredAIFunction
 *   (https://github.com/dotnet/extensions/blob/main/src/Libraries/Microsoft.Extensions.AI/ChatCompletion/FunctionInvokingChatClient.cs)
 * - CachingChatClient: a chave é o histórico mais as opções; guarda qualquer resposta; não usa o cache com ConversationId
 *   (https://github.com/dotnet/extensions/blob/main/src/Libraries/Microsoft.Extensions.AI/ChatCompletion/CachingChatClient.cs)
 *
 * O modelo, a pergunta e a ferramenta ObterPrevisao são exemplos nossos. O modelo simulado é determinístico:
 * sem resultado de função no histórico, pede a função; com o resultado, responde em texto.
 */

export type Layer = 'cache' | 'fn' | 'otel' | 'log';

export const LAYERS: { id: Layer; call: string; cls: string; does: string }[] = [
  { id: 'cache', call: '.UseDistributedCache(cache)', cls: 'DistributedCachingChatClient', does: 'Devolve a resposta guardada quando o mesmo histórico (com as mesmas opções) já passou por aqui; senão encaminha e guarda o que voltar.' },
  { id: 'fn', call: '.UseFunctionInvocation()', cls: 'FunctionInvokingChatClient', does: 'Quando a resposta de dentro traz um pedido de função, executa a função e manda o resultado de volta, em laço, até vir uma resposta sem pedido.' },
  { id: 'otel', call: '.UseOpenTelemetry()', cls: 'OpenTelemetryChatClient', does: 'Abre um span (e registra métricas) para cada chamada que passa por esta camada.' },
  { id: 'log', call: '.UseLogging()', cls: 'LoggingChatClient', does: 'Escreve no ILogger cada pedido e cada resposta que passam por esta camada.' },
];

export type Content =
  | { t: 'text'; text: string }
  | { t: 'call'; id: string; name: string; args: Record<string, string> }
  | { t: 'result'; id: string; result: string }
  | { t: 'approvalReq'; id: string }
  | { t: 'approvalRes'; id: string; approved: boolean };

export interface Msg { role: 'system' | 'user' | 'assistant' | 'tool'; contents: Content[] }

export interface TraceLine { depth: number; who: string; text: string; kind?: 'model' | 'tool' | 'hit' | 'warn' | 'ok' }

export interface Cfg {
  /** Ordem das chamadas Use*: a primeira é a camada mais externa. */
  pipeline: Layer[];
  /** A ferramenta vai embrulhada em ApprovalRequiredAIFunction. */
  approval: boolean;
}

export const QUESTION = 'Preciso de guarda-chuva em Curitiba amanhã?';
export const TOOL = 'ObterPrevisao';
const FORECAST = 'Curitiba, amanhã: chuva de 12 mm, 80% de chance.';
const DENIED = 'Não consegui consultar a previsão: a consulta foi negada. Confira num serviço de meteorologia antes de sair.';
const ANSWER = 'Sim. A previsão para amanhã em Curitiba é de chuva (80% de chance, 12 mm): leve o guarda-chuva.';

export const START_HISTORY: Msg[] = [
  { role: 'system', contents: [{ t: 'text', text: 'Você é um assistente de previsão do tempo.' }] },
  { role: 'user', contents: [{ t: 'text', text: QUESTION }] },
];

export interface Run {
  trace: TraceLine[];
  /** Mensagens que voltam para quem chamou client.GetResponseAsync. */
  response: Msg[];
  modelCalls: number;
  toolCalls: number;
  spans: number;
  logs: number;
  cacheHits: number;
  /** A resposta final é texto. */
  answered: boolean;
  /** Voltou um pedido de função que ninguém executou. */
  unhandledCall: boolean;
  /** Voltou um pedido de aprovação. */
  approvalPending: boolean;
}

const key = (h: Msg[]) => JSON.stringify(h);

/** O modelo simulado: pede a previsão até ter o resultado; depois responde em texto. */
function model(history: Msg[]): Msg {
  const result = history.flatMap((m) => m.contents).find((c) => c.t === 'result') as Extract<Content, { t: 'result' }> | undefined;
  if (result) return { role: 'assistant', contents: [{ t: 'text', text: result.result === FORECAST ? ANSWER : DENIED }] };
  return { role: 'assistant', contents: [{ t: 'call', id: 'call_1', name: TOOL, args: { cidade: 'Curitiba' } }] };
}

const describe = (m: Msg[]) =>
  m.flatMap((x) => x.contents).map((c) =>
    c.t === 'text' ? `texto: "${c.text.length > 48 ? c.text.slice(0, 48) + '…' : c.text}"`
      : c.t === 'call' ? `FunctionCallContent ${c.name}(cidade: "${c.args.cidade}")`
      : c.t === 'result' ? 'FunctionResultContent'
      : c.t === 'approvalReq' ? 'ToolApprovalRequestContent'
      : `ToolApprovalResponseContent (${c.approved ? 'aprovado' : 'negado'})`,
  ).join(', ');

/**
 * Manda um histórico pelo pipeline. `cache` é o armazenamento do DistributedCachingChatClient (mutado aqui).
 * Cada camada chama a de dentro (índice + 1); depois da última vem o cliente do provedor.
 */
export function send(cfg: Cfg, history: Msg[], cache: Map<string, Msg[]>): Run {
  const r: Run = { trace: [], response: [], modelCalls: 0, toolCalls: 0, spans: 0, logs: 0, cacheHits: 0, answered: false, unhandledCall: false, approvalPending: false };
  const line = (depth: number, who: string, text: string, kind?: TraceLine['kind']) => r.trace.push({ depth, who, text, kind });

  const call = (i: number, h: Msg[]): Msg[] => {
    const layer = cfg.pipeline[i];
    if (layer === undefined) {
      r.modelCalls++;
      const out = [model(h)];
      line(i, 'Claude (AsIChatClient)', `responde: ${describe(out)}`, 'model');
      return out;
    }
    const L = LAYERS.find((l) => l.id === layer)!;
    if (layer === 'log') {
      r.logs++;
      line(i, L.cls, `registra o pedido (${h.length} mensagens)`);
      const out = call(i + 1, h);
      line(i, L.cls, `registra a resposta: ${describe(out)}`);
      return out;
    }
    if (layer === 'otel') {
      r.spans++;
      line(i, L.cls, `abre o span #${r.spans} "chat"`);
      const out = call(i + 1, h);
      line(i, L.cls, 'fecha o span');
      return out;
    }
    if (layer === 'cache') {
      const k = key(h);
      const hit = cache.get(k);
      if (hit) {
        r.cacheHits++;
        line(i, L.cls, `acerto: este histórico já passou por aqui; devolve ${describe(hit)} sem encaminhar`, 'hit');
        return hit;
      }
      line(i, L.cls, 'histórico novo: encaminha');
      const out = call(i + 1, h);
      cache.set(k, out);
      line(i, L.cls, 'guarda a resposta');
      return out;
    }
    // fn: FunctionInvokingChatClient
    let hist = [...h];
    // Resposta a um pedido de aprovação que voltou ao chamador: executa (ou não) a função aprovada
    const lastUser = hist[hist.length - 1];
    const res = lastUser?.contents.find((c) => c.t === 'approvalRes') as Extract<Content, { t: 'approvalRes' }> | undefined;
    const produced: Msg[] = [];
    if (res) {
      const prev = [...hist].reverse().find((m) => m.contents.some((c) => c.t === 'call' && c.id === res.id));
      const fc = prev?.contents.find((c) => c.t === 'call' && c.id === res.id) as Extract<Content, { t: 'call' }> | undefined;
      if (fc && res.approved) {
        r.toolCalls++;
        line(i, L.cls, `aprovação recebida: executa ${fc.name}(cidade: "${fc.args.cidade}")`, 'tool');
        const tm: Msg = { role: 'tool', contents: [{ t: 'result', id: fc.id, result: FORECAST }] };
        hist = [...hist.slice(0, -1), tm];
        produced.push(tm);
      } else if (fc) {
        line(i, L.cls, `aprovação negada: ${fc.name} não roda; o modelo recebe a recusa`, 'warn');
        const tm: Msg = { role: 'tool', contents: [{ t: 'result', id: fc.id, result: 'O usuário negou a execução.' }] };
        hist = [...hist.slice(0, -1), tm];
        produced.push(tm);
      }
    }
    for (let it = 1; it <= 40; it++) {
      const out = call(i + 1, hist);
      const fc = out.flatMap((m) => m.contents).find((c) => c.t === 'call') as Extract<Content, { t: 'call' }> | undefined;
      if (!fc) return [...produced, ...out];
      if (cfg.approval) {
        line(i, L.cls, `${fc.name} é ApprovalRequiredAIFunction: não executa; devolve um ToolApprovalRequestContent`, 'warn');
        return [...produced, { role: 'assistant', contents: [fc, { t: 'approvalReq', id: fc.id }] }];
      }
      r.toolCalls++;
      line(i, L.cls, `executa ${fc.name}(cidade: "${fc.args.cidade}") → "${FORECAST}"`, 'tool');
      const tm: Msg = { role: 'tool', contents: [{ t: 'result', id: fc.id, result: FORECAST }] };
      hist = [...hist, ...out, tm];
      produced.push(...out, tm);
      line(i, L.cls, `manda o resultado de volta (iteração ${it + 1})`);
    }
    return produced;
  };

  r.response = call(0, history);
  // o que conta é a última mensagem: as anteriores são o rastro do laço de funções
  const last = r.response[r.response.length - 1]?.contents ?? [];
  r.answered = last.some((c) => c.t === 'text') && !last.some((c) => c.t === 'call' || c.t === 'approvalReq');
  r.approvalPending = last.some((c) => c.t === 'approvalReq');
  r.unhandledCall = !r.approvalPending && last.some((c) => c.t === 'call');
  if (r.answered) line(0, 'seu código', 'recebe a resposta em texto', 'ok');
  else if (r.approvalPending) line(0, 'seu código', 'recebe um pedido de aprovação: precisa perguntar ao usuário e mandar a resposta', 'warn');
  else if (r.unhandledCall) line(0, 'seu código', 'recebe um pedido de função que ninguém executou', 'warn');
  return r;
}

/** Monta a mensagem de resposta a um pedido de aprovação (o que requestContent.CreateResponse(true) faz). */
export function approvalReply(history: Msg[], response: Msg[], approved: boolean): Msg[] {
  const req = response.flatMap((m) => m.contents).find((c) => c.t === 'approvalReq') as Extract<Content, { t: 'approvalReq' }> | undefined;
  if (!req) return history;
  return [...history, ...response, { role: 'user', contents: [{ t: 'approvalRes', id: req.id, approved }] }];
}

/** O código C# do pipeline, como o aluno montou. */
export function code(cfg: Cfg): string {
  const tool = cfg.approval
    ? `AIFunction previsao = new ApprovalRequiredAIFunction(\n    AIFunctionFactory.Create(ObterPrevisao));`
    : `AIFunction previsao = AIFunctionFactory.Create(ObterPrevisao);`;
  return [
    'IChatClient client = new AnthropicClient()',
    '    .AsIChatClient("claude-sonnet-5-5")',
    '    .AsBuilder()',
    ...cfg.pipeline.map((l) => '    ' + LAYERS.find((x) => x.id === l)!.call),
    '    .Build();',
    '',
    tool,
    'ChatOptions options = new() { Tools = [previsao] };',
    'var response = await client.GetResponseAsync(history, options);',
  ].join('\n');
}
