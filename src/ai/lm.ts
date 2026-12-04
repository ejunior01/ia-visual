/**
 * Um "modelo de linguagem" de brinquedo: contagens de n-gramas de palavras num corpus pequeno.
 * Não tem nada de rede neural, mas expõe a mesma interface de um LLM: dado um contexto,
 * uma distribuição de probabilidade para a próxima unidade.
 */
import { rng as makeRng } from './text';

export const CORPUS = `
o gato dorme no sofá . o gato come peixe . o gato sobe no muro .
o cachorro dorme na varanda . o cachorro come ração . o cachorro late para o carteiro .
o modelo lê o contexto . o modelo prevê o próximo token . o modelo prevê a próxima palavra .
o modelo gera texto token a token . o modelo escolhe o token mais provável .
a rede aprende com dados . a rede aprende padrões . a rede prevê o próximo token .
o agente chama uma ferramenta . o agente lê o resultado . o agente decide o próximo passo .
o agente chama a ferramenta de busca . a ferramenta devolve o resultado .
o usuário pede um resumo . o usuário pede um exemplo . o modelo gera um resumo curto .
o céu está azul . o céu está nublado . o céu está azul hoje . o mar está calmo .
`;

export function words(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

export interface NGram {
  uni: Map<string, number>;
  bi: Map<string, Map<string, number>>;
  tri: Map<string, Map<string, number>>;
  total: number;
}

function bump(m: Map<string, Map<string, number>>, k: string, w: string) {
  let inner = m.get(k);
  if (!inner) m.set(k, (inner = new Map()));
  inner.set(w, (inner.get(w) ?? 0) + 1);
}

export function train(text = CORPUS): NGram {
  const ws = words(text);
  const uni = new Map<string, number>();
  const bi = new Map<string, Map<string, number>>();
  const tri = new Map<string, Map<string, number>>();
  ws.forEach((w, i) => {
    uni.set(w, (uni.get(w) ?? 0) + 1);
    if (i >= 1) bump(bi, ws[i - 1], w);
    if (i >= 2) bump(tri, `${ws[i - 2]} ${ws[i - 1]}`, w);
  });
  return { uni, bi, tri, total: ws.length };
}

export interface Prob { token: string; p: number }

/** Distribuição da próxima palavra. Usa o maior n-grama com dados (trigrama → bigrama → unigrama). */
export function nextDist(model: NGram, context: string[]): { dist: Prob[]; order: 1 | 2 | 3 } {
  const n = context.length;
  const pick = (m: Map<string, number> | undefined) => {
    if (!m || !m.size) return null;
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return [...m.entries()].map(([token, c]) => ({ token, p: c / total })).sort((a, b) => b.p - a.p);
  };
  if (n >= 2) {
    const d = pick(model.tri.get(`${context[n - 2]} ${context[n - 1]}`));
    if (d) return { dist: d, order: 3 };
  }
  if (n >= 1) {
    const d = pick(model.bi.get(context[n - 1]));
    if (d) return { dist: d, order: 2 };
  }
  return { dist: pick(model.uni)!, order: 1 };
}

// ---------- amostragem ----------

export interface SamplingOpts {
  temperature: number;
  topK: number; // 0 = desligado
  topP: number; // 1 = desligado
}

export interface Scored { token: string; logit: number; p: number; kept: boolean }

/** Aplica temperatura, top-k e top-p a logits. Temperatura 0 vira greedy (argmax). */
export function applySampling(logits: { token: string; logit: number }[], o: SamplingOpts): Scored[] {
  const sorted = [...logits].sort((a, b) => b.logit - a.logit);
  let probs: number[];
  if (o.temperature <= 0.001) {
    probs = sorted.map((_, i) => (i === 0 ? 1 : 0));
  } else {
    const scaled = sorted.map((l) => l.logit / o.temperature);
    const max = Math.max(...scaled);
    const ex = scaled.map((s) => Math.exp(s - max));
    const sum = ex.reduce((a, b) => a + b, 0);
    probs = ex.map((e) => e / sum);
  }
  const kept = sorted.map((_, i) => probs[i] > 0);
  if (o.topK > 0) for (let i = o.topK; i < kept.length; i++) kept[i] = false;
  if (o.topP < 1) {
    let cum = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (!kept[i]) continue;
      if (cum >= o.topP) kept[i] = false;
      cum += probs[i];
    }
  }
  const keptSum = probs.reduce((a, p, i) => a + (kept[i] ? p : 0), 0) || 1;
  return sorted.map((l, i) => ({ token: l.token, logit: l.logit, kept: kept[i], p: kept[i] ? probs[i] / keptSum : 0 }));
}

export function sampleFrom(dist: { token: string; p: number }[], r: number) {
  let acc = 0;
  for (const d of dist) {
    acc += d.p;
    if (r < acc) return d.token;
  }
  return dist.filter((d) => d.p > 0).at(-1)?.token ?? dist[0].token;
}

/** Sorteia n vezes e devolve a contagem por token. */
export function histogram(dist: { token: string; p: number }[], n: number, seed: number) {
  const r = makeRng(seed);
  const out: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const t = sampleFrom(dist, r());
    out[t] = (out[t] ?? 0) + 1;
  }
  return out;
}

/** Entropia em bits: o quanto a distribuição está "em dúvida". */
export function entropy(ps: number[]) {
  return -ps.reduce((a, p) => (p > 0 ? a + p * Math.log2(p) : a), 0);
}

/** Logits de exemplo para "O céu está ___". */
export const SKY_LOGITS = [
  { token: 'azul', logit: 3.1 },
  { token: 'nublado', logit: 2.3 },
  { token: 'limpo', logit: 1.9 },
  { token: 'escuro', logit: 1.5 },
  { token: 'cinza', logit: 1.2 },
  { token: 'lindo', logit: 0.9 },
  { token: 'estrelado', logit: 0.4 },
  { token: 'vermelho', logit: -0.4 },
  { token: 'triste', logit: -1.1 },
  { token: 'crocante', logit: -2.6 },
];
