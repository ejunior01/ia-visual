/**
 * Servidor MCP simulado ("notas"), para o laboratório Inspetor.
 * Segue os formatos da especificação 2026-07-28 (sem estado: cada requisição leva a versão,
 * as capacidades e o clientInfo em params._meta; entrada extra via "input_required" + requestState)
 * e também o modo legado 2025-11-25 (handshake initialize, sessão e pedidos iniciados pelo servidor).
 * Mensagens simplificadas: só o necessário para entender o protocolo.
 */

export type McpVersion = '2026-07-28' | '2025-11-25';
export const META = {
  version: 'io.modelcontextprotocol/protocolVersion',
  caps: 'io.modelcontextprotocol/clientCapabilities',
  info: 'io.modelcontextprotocol/clientInfo',
  serverInfo: 'io.modelcontextprotocol/serverInfo',
} as const;

export interface Msg { jsonrpc: '2.0'; id?: number | string; method?: string; params?: any; result?: any; error?: { code: number; message: string; data?: unknown } }
export interface Exchange { dir: 'c2s' | 's2c'; msg: Msg; note?: string }
export interface McpServerState { initialized: boolean; tasks: { titulo: string; prazo: string }[] }

export const SERVER_INFO = { name: 'notas-mcp', title: 'Notas da equipe', version: '1.4.0' };

const TOOLS = [
  {
    name: 'buscar_notas',
    title: 'Buscar notas',
    description: 'Busca nas notas de reunião da equipe. Devolve os trechos que citam o termo.',
    inputSchema: { type: 'object', properties: { termo: { type: 'string', description: 'Palavra ou frase a procurar' } }, required: ['termo'] },
  },
  {
    name: 'criar_tarefa',
    title: 'Criar tarefa',
    description: 'Cria uma tarefa no quadro da equipe. Se faltar o prazo, o servidor pergunta ao usuário.',
    inputSchema: { type: 'object', properties: { titulo: { type: 'string' }, prazo: { type: 'string', description: 'Data AAAA-MM-DD' } }, required: ['titulo'] },
    outputSchema: { type: 'object', properties: { id: { type: 'string' }, titulo: { type: 'string' }, prazo: { type: 'string' } }, required: ['id', 'titulo', 'prazo'] },
  },
];

const NOTES: Record<string, string> = {
  'notas://reunioes/2026-11-30': '# Reunião 30/11\n- Migrar o serviço de pagamentos para .NET 10 até o fim do mês.\n- Ana revisa o contrato do fornecedor de SMS.\n- Avaliar cache semântico nas respostas do chatbot.',
  'notas://reunioes/2026-12-02': '# Reunião 02/12\n- Chatbot: taxa de alucinação caiu de 7% para 2% com RAG híbrido.\n- Bruno cria os evals de regressão antes do próximo deploy.\n- Pagamentos: migração em 60%.',
};

const PROMPTS = [
  { name: 'resumir_reuniao', title: 'Resumir reunião', description: 'Gera um resumo com decisões e responsáveis', arguments: [{ name: 'data', description: 'AAAA-MM-DD', required: true }] },
];

const ok = (id: Msg['id'], result: any, version: McpVersion): Msg => ({
  jsonrpc: '2.0',
  id,
  result: version === '2026-07-28' ? { resultType: 'complete', ...result } : result,
});
const fail = (id: Msg['id'], code: number, message: string, data?: unknown): Msg => ({ jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } });

function encodeState(obj: unknown) {
  const raw = encodeURIComponent(JSON.stringify(obj));
  return btoa(raw).replace(/=+$/, '') + '.hmac-simulado';
}
function decodeState(s: string): any {
  try {
    const [b] = s.split('.');
    return JSON.parse(decodeURIComponent(atob(b)));
  } catch {
    return null;
  }
}

export function emptyServer(): McpServerState {
  return { initialized: false, tasks: [] };
}

/** Processa uma mensagem do cliente. Devolve as trocas resultantes (resposta e, no modo legado, pedidos do servidor). */
export function handle(state: McpServerState, req: Msg, version: McpVersion): { state: McpServerState; out: Exchange[] } {
  const out: Exchange[] = [];
  const s: McpServerState = { initialized: state.initialized, tasks: [...state.tasks] };
  const reply = (msg: Msg, note?: string) => out.push({ dir: 's2c', msg, note });

  if (req?.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    reply(fail(req?.id ?? null as any, -32600, 'Invalid Request'), 'Toda mensagem é JSON-RPC 2.0 com "jsonrpc": "2.0" e um "method".');
    return { state: s, out };
  }
  const { id, method } = req;
  const params = req.params ?? {};

  if (method.startsWith('notifications/')) {
    // notificações não têm id nem resposta
    if (method === 'notifications/initialized' && version === '2025-11-25') s.initialized = true;
    return { state: s, out };
  }

  if (version === '2026-07-28') {
    if (method === 'initialize') {
      reply(fail(id, -32601, 'Method not found'), 'Em 2026-07-28 não há handshake: cada requisição carrega a versão em _meta. Use server/discover para conhecer o servidor.');
      return { state: s, out };
    }
    const meta = params._meta ?? {};
    const missing = [META.version, META.caps].filter((k) => !(k in meta));
    if (missing.length) {
      reply(fail(id, -32602, 'Invalid params', { missing }), 'Faltam campos obrigatórios em params._meta. Sem estado no servidor, cada requisição precisa se apresentar.');
      return { state: s, out };
    }
    const v = meta[META.version];
    if (v !== '2026-07-28' && v !== '2025-11-25') {
      reply(fail(id, -32022, 'Unsupported protocol version', { supported: ['2026-07-28', '2025-11-25'], requested: v }), 'O servidor recusa a versão e informa as que aceita.');
      return { state: s, out };
    }
  } else {
    if (method === 'server/discover') {
      reply(fail(id, -32601, 'Method not found'), 'server/discover só existe a partir de 2026-07-28.');
      return { state: s, out };
    }
    if (method !== 'initialize' && method !== 'ping' && !s.initialized) {
      reply(fail(id, -32600, 'Session not initialized'), 'No modo legado, nada funciona antes do initialize + notifications/initialized.');
      return { state: s, out };
    }
  }

  switch (method) {
    case 'server/discover':
      reply(
        ok(id, {
          supportedVersions: ['2026-07-28', '2025-11-25'],
          capabilities: { tools: {}, resources: {}, prompts: {} },
          _meta: { [META.serverInfo]: SERVER_INFO },
          instructions: 'Servidor de notas de reunião e tarefas da equipe.',
          ttlMs: 3600000,
          cacheScope: 'public',
        }, version),
        'O cliente descobre versões, capacidades e instruções. Pode guardar em cache por ttlMs.',
      );
      break;
    case 'initialize':
      s.initialized = false;
      reply(
        ok(id, { protocolVersion: '2025-11-25', capabilities: { tools: {}, resources: {}, prompts: {} }, serverInfo: SERVER_INFO, instructions: 'Servidor de notas de reunião e tarefas da equipe.' }, version),
        'Handshake legado: negocia versão e capacidades e abre uma sessão. Falta o cliente mandar notifications/initialized.',
      );
      break;
    case 'ping':
      reply(ok(id, {}, version));
      break;
    case 'tools/list':
      reply(ok(id, { tools: TOOLS, ...(version === '2026-07-28' ? { ttlMs: 300000, cacheScope: 'public' } : {}) }, version), 'O host repassa esses nomes, descrições e schemas ao modelo.');
      break;
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) {
        reply(fail(id, -32602, `Unknown tool: ${params.name}`), 'Erro de protocolo: a ferramenta não existe.');
        break;
      }
      const args = params.arguments ?? {};
      if (tool.name === 'buscar_notas') {
        const termo = String(args.termo ?? '').toLowerCase();
        if (!termo) {
          reply(ok(id, { content: [{ type: 'text', text: 'Informe "termo".' }], isError: true }, version), 'Erro de execução vai no resultado (isError), para o modelo poder corrigir e tentar de novo.');
          break;
        }
        const hits = Object.entries(NOTES).flatMap(([uri, txt]) => txt.split('\n').filter((l) => l.toLowerCase().includes(termo)).map((l) => `${uri}: ${l.replace(/^- /, '')}`));
        reply(ok(id, { content: [{ type: 'text', text: hits.length ? hits.join('\n') : `Nada encontrado para "${termo}".` }], isError: false }, version));
        break;
      }
      // criar_tarefa
      let titulo = String(args.titulo ?? '');
      let prazo = args.prazo ? String(args.prazo) : '';
      if (!titulo) {
        reply(ok(id, { content: [{ type: 'text', text: 'Campo obrigatório: titulo.' }], isError: true }, version));
        break;
      }
      if (!prazo && version === '2026-07-28') {
        const resp = params.inputResponses?.prazo;
        const st = params.requestState ? decodeState(params.requestState) : null;
        if (resp && st) {
          if (resp.action !== 'accept') {
            reply(ok(id, { content: [{ type: 'text', text: 'Usuário recusou informar o prazo. Tarefa não criada.' }], isError: true }, version));
            break;
          }
          titulo = st.titulo;
          prazo = String(resp.content?.prazo ?? '');
        } else {
          reply(
            ok(id, {
              resultType: 'input_required',
              inputRequests: {
                prazo: {
                  method: 'elicitation/create',
                  params: { mode: 'form', message: `Qual o prazo da tarefa "${titulo}"?`, requestedSchema: { type: 'object', properties: { prazo: { type: 'string', format: 'date' } }, required: ['prazo'] } },
                },
              },
              requestState: encodeState({ titulo }),
            }, version),
            'O servidor não guarda nada: devolve "input_required" com a pergunta e um requestState. O cliente pergunta ao usuário e repete a chamada com id novo, inputResponses e o mesmo requestState.',
          );
          break;
        }
      }
      if (!prazo && version === '2025-11-25') {
        out.push({
          dir: 's2c',
          msg: { jsonrpc: '2.0', id: 'srv-1', method: 'elicitation/create', params: { message: `Qual o prazo da tarefa "${titulo}"?`, requestedSchema: { type: 'object', properties: { prazo: { type: 'string', format: 'date' } }, required: ['prazo'] } } },
          note: 'Legado: no meio da chamada, o SERVIDOR envia um pedido ao cliente pela sessão aberta e espera a resposta.',
        });
        out.push({ dir: 'c2s', msg: { jsonrpc: '2.0', id: 'srv-1', result: { action: 'accept', content: { prazo: '2026-12-15' } } }, note: 'O cliente responde (simulamos o usuário digitando 2026-12-15).' });
        prazo = '2026-12-15';
      }
      const task = { id: `T-${100 + s.tasks.length + 1}`, titulo, prazo };
      s.tasks.push({ titulo, prazo });
      reply(ok(id, { content: [{ type: 'text', text: JSON.stringify(task) }], structuredContent: task, isError: false }, version), 'structuredContent segue o outputSchema; o texto serializado vai junto por compatibilidade.');
      break;
    }
    case 'resources/list':
      reply(ok(id, { resources: Object.keys(NOTES).map((uri) => ({ uri, name: uri.split('/').pop(), mimeType: 'text/markdown' })) }, version), 'Recursos são controlados pela aplicação: o host decide o que anexar ao contexto.');
      break;
    case 'resources/templates/list':
      reply(ok(id, { resourceTemplates: [{ uriTemplate: 'notas://reunioes/{data}', name: 'Reunião por data', mimeType: 'text/markdown' }] }, version));
      break;
    case 'resources/read': {
      const text = NOTES[params.uri];
      if (!text) reply(fail(id, -32602, 'Resource not found', { uri: params.uri }));
      else reply(ok(id, { contents: [{ uri: params.uri, mimeType: 'text/markdown', text }], ...(version === '2026-07-28' ? { ttlMs: 60000, cacheScope: 'private' } : {}) }, version));
      break;
    }
    case 'prompts/list':
      reply(ok(id, { prompts: PROMPTS }, version), 'Prompts são controlados pelo usuário: viram comandos ou atalhos na interface.');
      break;
    case 'prompts/get': {
      const data = params.arguments?.data;
      if (params.name !== 'resumir_reuniao') reply(fail(id, -32602, `Unknown prompt: ${params.name}`));
      else if (!data) reply(fail(id, -32602, 'Missing required argument: data'));
      else
        reply(ok(id, {
          description: 'Resumo de reunião',
          messages: [{ role: 'user', content: { type: 'text', text: `Resuma a reunião de ${data} em: decisões, responsáveis e prazos.\n\n${NOTES[`notas://reunioes/${data}`] ?? '(sem nota para essa data)'}` } }],
        }, version));
      break;
    }
    default:
      reply(fail(id, -32601, 'Method not found'));
  }
  return { state: s, out };
}

/** Monta uma requisição já com o _meta exigido pela versão. */
export function request(id: number, method: string, params: Record<string, unknown>, version: McpVersion, withMeta = true): Msg {
  if (version === '2025-11-25' || !withMeta) return { jsonrpc: '2.0', id, method, params };
  return {
    jsonrpc: '2.0',
    id,
    method,
    params: { ...params, _meta: { [META.version]: '2026-07-28', [META.caps]: {}, [META.info]: { name: 'ia-visual-inspetor', version: '1.0.0' } } },
  };
}
