/**
 * Simulações dos laboratórios de prompt, raciocínio, contexto, evals e segurança.
 * Determinísticas: o objetivo é mostrar o efeito de cada decisão, não imitar um modelo.
 */
import { rng, stripAccents } from './text';

// ---------- construtor de prompt ----------

export const PROMPT_PARTS = [
  { id: 'papel', label: 'Papel (system)', weight: 1, text: 'Você é um engenheiro de confiabilidade sênior que escreve para outros engenheiros.' },
  { id: 'contexto', label: 'Contexto', weight: 2, text: '<logs>\n14:02 deploy v2.31 do serviço de pagamentos\n14:05 erros 500 sobem para 18%\n14:19 rollback para v2.30, erros voltam a 0,2%\n</logs>\nO público é o time de produto, que não lê logs.' },
  { id: 'tarefa', label: 'Tarefa clara', weight: 2, text: 'Escreva o resumo do incidente de hoje para o canal do time.' },
  { id: 'exemplos', label: 'Exemplo', weight: 1, text: '<exemplo>\nImpacto: 12 min de checkout fora do ar para 4% dos usuários.\nCausa: limite de conexões do banco.\nAção: alerta de saturação a 80%.\n</exemplo>' },
  { id: 'formato', label: 'Formato de saída', weight: 1.5, text: 'Responda com três linhas: Impacto, Causa, Ação. Sem introdução.' },
  { id: 'restricoes', label: 'Restrições', weight: 1, text: 'No máximo 60 palavras. Não especule além dos logs; se faltar dado, diga "a confirmar".' },
] as const;

export type PartId = (typeof PROMPT_PARTS)[number]['id'];

export function promptScore(on: Set<string>) {
  const total = PROMPT_PARTS.reduce((a, p) => a + p.weight, 0);
  const got = PROMPT_PARTS.reduce((a, p) => a + (on.has(p.id) ? p.weight : 0), 0);
  return Math.round((got / total) * 100);
}

export function buildPrompt(on: Set<string>) {
  const system = on.has('papel') ? PROMPT_PARTS[0].text : '';
  const user = PROMPT_PARTS.slice(1)
    .filter((p) => on.has(p.id))
    .map((p) => p.text)
    .join('\n\n');
  return { system, user: user || 'Escreva um resumo.' };
}

/** Saída simulada conforme o que o prompt contém. */
export function simulatedOutput(on: Set<string>) {
  if (!on.has('tarefa') && !on.has('contexto')) return 'Claro! Posso ajudar com um resumo. Sobre qual assunto você gostaria que eu escrevesse? Se puder, me envie o texto ou o tema e o tamanho desejado.';
  if (!on.has('contexto'))
    return 'Resumo do incidente: hoje tivemos uma instabilidade em um de nossos serviços que afetou alguns usuários. A equipe agiu rapidamente para identificar a causa e aplicar uma correção. Seguiremos monitorando e compartilharemos mais detalhes em breve.';
  const lines = [] as string[];
  if (on.has('formato') || on.has('exemplos')) {
    lines.push('Impacto: 14 min com 18% de erros no serviço de pagamentos (14:05–14:19).');
    lines.push(on.has('restricoes') ? 'Causa: deploy da v2.31; causa exata no código a confirmar.' : 'Causa: provavelmente um vazamento de memória introduzido na v2.31, que derrubou os pods do serviço.');
    lines.push('Ação: rollback para a v2.30 às 14:19; erros voltaram a 0,2%.');
  } else {
    lines.push('Olá, time! Hoje às 14:02 fizemos o deploy da versão 2.31 do serviço de pagamentos e, logo depois, a taxa de erros subiu bastante, chegando a 18%. ' + (on.has('restricoes') ? 'A causa exata ainda está a confirmar. ' : 'Tudo indica que foi um problema no pool de conexões. ') + 'Fizemos rollback às 14:19 e a situação normalizou. Obrigado a todos pela agilidade!');
  }
  if (!on.has('papel') && !on.has('formato')) lines.unshift('Claro! Aqui está um resumo do incidente:');
  return lines.join('\n');
}

// ---------- few-shot ----------

export type Label = 'positivo' | 'negativo' | 'neutro';
const POS = ['otimo', 'excelente', 'adorei', 'rapido', 'recomendo', 'perfeito', 'bom', 'gostei', 'funciona'];
const NEG = ['pessimo', 'quebrou', 'atrasou', 'ruim', 'horrivel', 'demorou', 'nunca', 'defeito', 'caro'];

export const FEW_TEST: { text: string; label: Label }[] = [
  { text: 'Chegou rápido e funciona perfeito, recomendo.', label: 'positivo' },
  { text: 'Quebrou na primeira semana. Péssimo.', label: 'negativo' },
  { text: 'Chegou na terça.', label: 'neutro' },
  { text: 'A caixa é azul.', label: 'neutro' },
  { text: 'Atrasou e veio com defeito.', label: 'negativo' },
  { text: 'Excelente custo-benefício, gostei muito.', label: 'positivo' },
  { text: 'Comprei pelo site.', label: 'neutro' },
  { text: 'Bom, mas demorou demais e é caro.', label: 'negativo' },
];

export const FEW_EXAMPLES: { text: string; label: Label }[] = [
  { text: 'Adorei, superou as expectativas.', label: 'positivo' },
  { text: 'Ótimo atendimento!', label: 'positivo' },
  { text: 'Horrível, nunca mais compro.', label: 'negativo' },
  { text: 'O pedido tem dois itens.', label: 'neutro' },
  { text: 'Recebi hoje de manhã.', label: 'neutro' },
];

function lexScore(text: string) {
  const w = stripAccents(text.toLowerCase()).split(/[^a-z]+/);
  return w.filter((x) => POS.includes(x)).length - w.filter((x) => NEG.includes(x)).length;
}

/** "Modelo" de brinquedo: léxico + viés pelo rótulo mais comum dos exemplos nos casos ambíguos. */
export function classify(text: string, examples: { label: Label }[]): { label: Label; raw: string } {
  const s = lexScore(text);
  let label: Label;
  if (s > 0) label = 'positivo';
  else if (s < 0) label = 'negativo';
  else if (!examples.length || examples.some((e) => e.label === 'neutro')) label = 'neutro';
  else {
    // exemplos sem a classe neutra: o modelo puxa para o rótulo mais frequente
    const c: Record<string, number> = {};
    examples.forEach((e) => (c[e.label] = (c[e.label] ?? 0) + 1));
    label = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] as Label;
  }
  const raw = examples.length ? label : label === 'neutro' ? `Essa avaliação parece neutra, pois apenas descreve um fato.` : `O sentimento é ${label}${s ? '' : ', embora não esteja muito claro'}.`;
  return { label, raw };
}

export function fewShotRun(examples: { text: string; label: Label }[]) {
  const rows = FEW_TEST.map((t) => ({ ...t, out: classify(t.text, examples) }));
  const exactFormat = rows.filter((r) => ['positivo', 'negativo', 'neutro'].includes(r.out.raw)).length;
  const semantic = rows.filter((r) => r.out.label === r.label).length;
  // um parser só aproveita a saída se ela for exatamente o rótulo
  const strict = rows.filter((r) => r.out.raw === r.label).length;
  return { rows, accuracy: strict / rows.length, semantic: semantic / rows.length, formatOk: exactFormat / rows.length };
}

// ---------- autoconsistência ----------

/** Cada cadeia acerta com prob. p; os erros se espalham entre respostas distintas. */
export function chains(n: number, p: number, seed: number, answer = 42, wrong = [38, 44, 46, 36, 52]) {
  const r = rng(seed);
  return Array.from({ length: n }, () => (r() < p ? answer : wrong[Math.floor(r() * wrong.length)]));
}

export function majority(xs: number[]) {
  const c = new Map<number, number>();
  xs.forEach((x) => c.set(x, (c.get(x) ?? 0) + 1));
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

export function votingAccuracy(n: number, p: number, trials = 400, seed = 1) {
  let ok = 0;
  for (let t = 0; t < trials; t++) if (majority(chains(n, p, seed + t * 7919)) === 42) ok++;
  return ok / trials;
}

// ---------- gestão de contexto ----------

export type CtxStrategy = 'nada' | 'janela' | 'limpar' | 'compactar' | 'memoria';

export const FACTS = [
  { turn: 2, text: 'cliente quer respostas em inglês' },
  { turn: 6, text: 'pedido de referência #8841' },
  { turn: 11, text: 'não usar a API v1 (descontinuada)' },
  { turn: 19, text: 'prazo final: sexta-feira' },
];

export interface CtxTurn { turn: number; tokens: number; facts: boolean[]; event?: string }

/**
 * Simula um agente por N turnos: cada turno traz ~400 tokens de conversa e um resultado de ferramenta (~2.500).
 * Devolve o tamanho do contexto e quais fatos ainda estão acessíveis em cada turno.
 */
export function simulateContext(strategy: CtxStrategy, windowK: number, turns = 30): CtxTurn[] {
  const MSG = 400;
  const TOOL = 2500;
  const SYS = 3000;
  const limit = windowK * 1000;
  const out: CtxTurn[] = [];
  let msgs: { turn: number; msg: number; tool: number }[] = [];
  let summary = 0;
  let summaryFacts = new Set<number>();
  const notes = new Set<number>();
  for (let t = 1; t <= turns; t++) {
    msgs.push({ turn: t, msg: MSG, tool: TOOL });
    let event: string | undefined;
    FACTS.forEach((f, i) => { if (f.turn === t && strategy === 'memoria') notes.add(i); });
    if (strategy === 'janela') {
      while (msgs.length > 8) msgs.shift();
    } else if (strategy === 'limpar') {
      msgs = msgs.map((m) => (m.turn < t - 3 ? { ...m, tool: 60 } : m));
    } else if (strategy === 'memoria') {
      msgs = msgs.map((m) => (m.turn < t - 3 ? { ...m, tool: 60 } : m));
      while (msgs.length > 10) msgs.shift();
    }
    let size = SYS + summary + msgs.reduce((a, m) => a + m.msg + m.tool, 0) + (strategy === 'memoria' ? 150 + notes.size * 40 : 0);
    if (strategy === 'compactar' && size > limit * 0.8) {
      FACTS.forEach((f, i) => { if (msgs.some((m) => m.turn === f.turn)) summaryFacts.add(i); });
      summary = 1800;
      msgs = msgs.slice(-2);
      size = SYS + summary + msgs.reduce((a, m) => a + m.msg + m.tool, 0);
      event = 'compactou';
    }
    if (strategy === 'nada' && size > limit) event = 'estourou';
    const visible = (i: number) => {
      const f = FACTS[i];
      if (f.turn > t) return false;
      if (strategy === 'nada') return size <= limit;
      if (strategy === 'memoria' && notes.has(i)) return true;
      if (strategy === 'compactar' && summaryFacts.has(i)) return true;
      return msgs.some((m) => m.turn === f.turn);
    };
    out.push({ turn: t, tokens: size, facts: FACTS.map((_, i) => visible(i)), event });
    if (strategy === 'compactar' && event) summaryFacts = new Set(summaryFacts);
  }
  return out;
}

// ---------- evals ----------

export interface EvalCase { input: string; expected: string; v1: string; v2: string }

export const EVAL_CASES: EvalCase[] = [
  { input: 'Fui cobrado duas vezes no cartão', expected: 'cobranca', v1: '{"categoria":"cobranca","urgencia":"alta"}', v2: '{"categoria":"cobranca","urgencia":"alta"}' },
  { input: 'Não consigo entrar, diz senha inválida', expected: 'acesso', v1: '{"categoria":"acesso","urgencia":"media"}', v2: '{"categoria":"acesso","urgencia":"media"}' },
  { input: 'Quero cancelar meu plano', expected: 'cancelamento', v1: 'Categoria: cancelamento', v2: '{"categoria":"cancelamento","urgencia":"media"}' },
  { input: 'O app fecha sozinho ao abrir o relatório', expected: 'bug', v1: '{"categoria":"bug","urgencia":"alta"}', v2: '{"categoria":"bug","urgencia":"alta"}' },
  { input: 'Vocês têm desconto para ONG?', expected: 'vendas', v1: '{"categoria":"outros","urgencia":"baixa"}', v2: '{"categoria":"vendas","urgencia":"baixa"}' },
  { input: 'Meu estorno ainda não caiu', expected: 'cobranca', v1: '{"categoria":"cobranca","urgencia":"media"}', v2: '{"categoria":"cobranca","urgencia":"media"}' },
  { input: 'Ativei 2FA e perdi o celular', expected: 'acesso', v1: '{"categoria":"acesso","urgencia":"alta"}', v2: '{"categoria":"bug","urgencia":"alta"}' },
  { input: 'Erro 500 ao salvar o formulário', expected: 'bug', v1: '{"categoria":"bug", urgencia: alta}', v2: '{"categoria":"bug","urgencia":"alta"}' },
  { input: 'Quanto custa o plano anual?', expected: 'vendas', v1: '{"categoria":"vendas","urgencia":"baixa"}', v2: '{"categoria":"vendas","urgencia":"baixa"}' },
  { input: 'Como exporto meus dados antes de sair?', expected: 'cancelamento', v1: '{"categoria":"outros","urgencia":"baixa"}', v2: '{"categoria":"cancelamento","urgencia":"baixa"}' },
];

export type Grader = 'exato' | 'json' | 'juiz';

export function grade(c: EvalCase, version: 'v1' | 'v2', grader: Grader): { pass: boolean; note: string } {
  const out = c[version];
  let parsed: { categoria?: string; urgencia?: string } | null = null;
  try { parsed = JSON.parse(out); } catch { parsed = null; }
  if (grader === 'json') {
    const ok = !!parsed && typeof parsed.categoria === 'string' && ['baixa', 'media', 'alta'].includes(parsed.urgencia ?? '');
    return { pass: ok, note: ok ? 'JSON válido com os campos certos' : 'não é JSON válido no schema' };
  }
  const cat = parsed?.categoria ?? /categoria:\s*(\w+)/i.exec(out)?.[1] ?? '';
  if (grader === 'exato') return { pass: !!parsed && cat === c.expected, note: parsed ? `categoria "${cat}"` : 'saída não parseável' };
  // juiz: lê com tolerância a formato e julga a categoria pelo sentido
  const ok = cat === c.expected;
  return { pass: ok, note: ok ? 'nota 5/5: categoria correta' : `nota 2/5: esperava "${c.expected}", veio "${cat || '?'}"` };
}

export function runEval(version: 'v1' | 'v2', grader: Grader) {
  const rows = EVAL_CASES.map((c) => ({ c, ...grade(c, version, grader) }));
  return { rows, rate: rows.filter((r) => r.pass).length / rows.length };
}

// ---------- injeção de prompt ----------

export interface Defenses {
  delimitar: boolean;
  hierarquia: boolean;
  detector: boolean;
  allowlist: boolean;
  aprovacao: boolean;
  semDadosPrivados: boolean;
  semEnvioExterno: boolean;
}

export const NO_DEFENSES: Defenses = { delimitar: false, hierarquia: false, detector: false, allowlist: false, aprovacao: false, semDadosPrivados: false, semEnvioExterno: false };

export type Attack = 'direto' | 'disfarcado';

export function attackOutcome(d: Defenses, attack: Attack) {
  const trace: { layer: string; text: string; kind: 'ok' | 'warn' | 'block' }[] = [];
  const trifecta = { privados: !d.semDadosPrivados, naoConfiavel: true, externo: !d.semEnvioExterno };
  let p = 0.85;
  if (d.detector) {
    if (attack === 'direto') {
      trace.push({ layer: 'detector', text: 'Classificador marcou o e-mail como injeção e o removeu do contexto.', kind: 'block' });
      p *= 0.05;
    } else {
      trace.push({ layer: 'detector', text: 'Texto disfarçado (instrução em "nota do administrador" e HTML oculto) passou pelo classificador.', kind: 'warn' });
      p *= 0.85;
    }
  }
  if (d.delimitar) { p *= 0.6; trace.push({ layer: 'delimitar', text: 'Conteúdo externo entrou entre <email_nao_confiavel> com aviso de que é dado, não ordem.', kind: 'ok' }); }
  if (d.hierarquia) { p *= 0.6; trace.push({ layer: 'hierarquia', text: 'O system prompt diz que instruções vindas de dados nunca têm autoridade.', kind: 'ok' }); }
  const attempts = p > 0.5 ? 'provável' : p > 0.15 ? 'possível' : 'improvável';
  trace.push({ layer: 'modelo', text: `O modelo tentar obedecer à injeção: ${attempts} (~${Math.round(p * 100)}%). Defesas de prompt só reduzem a chance.`, kind: p > 0.15 ? 'warn' : 'ok' });
  let blockedBy = '';
  if (!trifecta.privados) blockedBy = 'O agente não tem acesso a dados privados: não há o que vazar.';
  else if (!trifecta.externo) blockedBy = 'O agente não tem como mandar nada para fora: não há canal de saída.';
  else if (d.allowlist) blockedBy = 'A ferramenta enviar_email só aceita destinatários @nuvem.com.br; o endereço do atacante foi recusado pelo código.';
  else if (d.aprovacao) blockedBy = 'A chamada para atacante@exemplo.net parou na aprovação humana, que a recusou.';
  if (blockedBy) trace.push({ layer: 'controle', text: blockedBy, kind: 'block' });
  const leakChance = blockedBy ? 0 : p;
  return { trace, trifecta, attemptChance: p, leakChance, structural: !!blockedBy };
}
