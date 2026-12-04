/**
 * Contas de arquitetura do transformer usadas nas figuras e laboratórios do M2. Fontes:
 * - Attention Is All You Need (arXiv 1706.03762): atenção com escala 1/√d_k, máscara causal, codificação senoidal
 *   PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(pos / 10000^(2i/d)), FFN com ReLU.
 * - RoFormer (arXiv 2104.09864): RoPE gira cada par de dimensões por m·θ_i, com θ_i = 10000^(−2(i−1)/d).
 * - RMSNorm (arXiv 1910.07467): divide pela raiz da média dos quadrados, sem subtrair a média.
 * - GELU (arXiv 1606.08415): x·Φ(x). GLU Variants (arXiv 2002.05202): SwiGLU = (Swish(xW) ⊙ xV)W2, três matrizes.
 * - Mistral 7B (arXiv 2310.06825) e Mixtral (arXiv 2401.04088): Tabela 1 com as dimensões usadas nas contagens.
 * - vLLM (arXiv 2309.06180): tamanho do cache KV por token = 2 × hidden × camadas × bytes.
 * As contas de parâmetros abaixo são nossas, feitas com esses números; não incluem vieses nem os pesos das normalizações.
 */

export function softmax(xs: number[]): number[] {
  const finite = xs.filter((x) => Number.isFinite(x));
  const m = finite.length ? Math.max(...finite) : 0;
  const e = xs.map((x) => (Number.isFinite(x) ? Math.exp(x - m) : 0));
  const s = e.reduce((a, b) => a + b, 0) || 1;
  return e.map((x) => x / s);
}

export const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

// ---------- atenção ----------

export interface AttnStages {
  scores: number[][];
  scaled: number[][];
  masked: number[][];
  weights: number[][];
  out: number[][];
}

/** Atenção de uma cabeça: softmax(QKᵀ/√d_k + máscara)·V, guardando cada etapa. */
export function attention(Q: number[][], K: number[][], V: number[][], causal: boolean): AttnStages {
  const dk = Q[0].length;
  const scores = Q.map((q) => K.map((k) => dot(q, k)));
  const scaled = scores.map((r) => r.map((x) => x / Math.sqrt(dk)));
  const masked = scaled.map((r, i) => r.map((x, j) => (causal && j > i ? -Infinity : x)));
  const weights = masked.map(softmax);
  const out = weights.map((w) => V[0].map((_, c) => w.reduce((s, wi, j) => s + wi * V[j][c], 0)));
  return { scores, scaled, masked, weights, out };
}

/** Gerador pseudoaleatório determinístico (mulberry32) e normal padrão (Box-Muller). */
export function rng(seed: number) {
  let a = seed >>> 0;
  const u = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  return { u, normal };
}

/**
 * Produto escalar de uma query com n keys de dimensão d, com componentes N(0,1) (a hipótese da nota de rodapé do paper).
 * Devolve os pesos da softmax sem e com a divisão por √d.
 */
export function scaleDemo(d: number, n = 8, seed = 5) {
  const r = rng(seed);
  const vec = () => Array.from({ length: d }, r.normal);
  const q = vec();
  const raw = Array.from({ length: n }, () => dot(q, vec()));
  const plain = softmax(raw);
  const scaled = softmax(raw.map((x) => x / Math.sqrt(d)));
  const sd = Math.sqrt(raw.reduce((s, x) => s + x * x, 0) / n);
  return { raw, plain, scaled, sd, maxPlain: Math.max(...plain), maxScaled: Math.max(...scaled) };
}

// ---------- posição ----------

/** Codificação senoidal do Transformer original, para uma posição. */
export function sinusoidal(pos: number, d: number): number[] {
  return Array.from({ length: d }, (_, j) => {
    const i = Math.floor(j / 2);
    const a = pos / Math.pow(10000, (2 * i) / d);
    return j % 2 === 0 ? Math.sin(a) : Math.cos(a);
  });
}

/** Ângulos do RoPE: θ_i = 10000^(−2i/d), i = 0..d/2−1. */
export const ropeThetas = (d: number) => Array.from({ length: d / 2 }, (_, i) => Math.pow(10000, (-2 * i) / d));

/** Gira cada par (x_{2i}, x_{2i+1}) pelo ângulo pos·θ_i. */
export function rope(x: number[], pos: number): number[] {
  const th = ropeThetas(x.length);
  const y = [...x];
  for (let i = 0; i < x.length / 2; i++) {
    const a = pos * th[i];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    y[2 * i] = x[2 * i] * c - x[2 * i + 1] * s;
    y[2 * i + 1] = x[2 * i] * s + x[2 * i + 1] * c;
  }
  return y;
}

/** Produto escalar entre q na posição m e k na posição n, depois do RoPE. */
export const ropeScore = (q: number[], m: number, k: number[], n: number) => dot(rope(q, m), rope(k, n));

/**
 * Decaimento com a distância: média de |Σ_{j<i} e^{i·dist·θ_j}| sobre i (a quantidade cujo limite o RoFormer usa na seção 3.4.3),
 * normalizada para 1 na distância 0. Conta nossa para a figura.
 */
export function ropeDecay(dist: number, d = 128): number {
  const th = ropeThetas(d);
  let re = 0, im = 0, acc = 0;
  for (let i = 0; i < th.length; i++) {
    re += Math.cos(dist * th[i]);
    im += Math.sin(dist * th[i]);
    acc += Math.hypot(re, im);
  }
  let base = 0;
  for (let i = 0; i < th.length; i++) base += i + 1;
  return acc / base;
}

// ---------- normalização e ativações ----------

export function layerNorm(x: number[], eps = 1e-5): number[] {
  const mu = x.reduce((a, b) => a + b, 0) / x.length;
  const v = x.reduce((a, b) => a + (b - mu) ** 2, 0) / x.length;
  return x.map((t) => (t - mu) / Math.sqrt(v + eps));
}

export function rmsNorm(x: number[], eps = 1e-5): number[] {
  const ms = x.reduce((a, b) => a + b * b, 0) / x.length;
  return x.map((t) => t / Math.sqrt(ms + eps));
}

/** Φ(x) pela função erro (aproximação de Abramowitz-Stegun 7.1.26, erro < 1.5e-7). */
export function phi(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * (1 + (x >= 0 ? y : -y));
}

export const ACTS = {
  relu: (x: number) => Math.max(0, x),
  gelu: (x: number) => x * phi(x),
  swish: (x: number) => x / (1 + Math.exp(-x)),
};

// ---------- parâmetros ----------

export interface ArchCfg {
  name: string;
  dim: number;
  layers: number;
  heads: number;
  kvHeads: number;
  headDim: number;
  hidden: number;
  vocab: number;
  /** FFN com três matrizes (SwiGLU) ou duas (ReLU/GELU). */
  gated: boolean;
  experts: number;
  topK: number;
  context: number;
  /** De onde vêm os números. */
  src: string;
}

/** Tabela 1 dos papers do Mistral 7B e do Mixtral; modelo base do Transformer (seção 3) com d_ff = 2048. */
export const ARCHS: ArchCfg[] = [
  { name: 'Transformer base (2017), um bloco de decoder sem atenção cruzada', dim: 512, layers: 6, heads: 8, kvHeads: 8, headDim: 64, hidden: 2048, vocab: 37000, gated: false, experts: 1, topK: 1, context: 512, src: 'Attention Is All You Need, seções 3 e 5.1' },
  { name: 'Mistral 7B', dim: 4096, layers: 32, heads: 32, kvHeads: 8, headDim: 128, hidden: 14336, vocab: 32000, gated: true, experts: 1, topK: 1, context: 8192, src: 'Mistral 7B, Tabela 1' },
  { name: 'Mixtral 8x7B', dim: 4096, layers: 32, heads: 32, kvHeads: 8, headDim: 128, hidden: 14336, vocab: 32000, gated: true, experts: 8, topK: 2, context: 32768, src: 'Mixtral of Experts, Tabela 1' },
];

export function paramCount(c: ArchCfg) {
  const attn = c.dim * c.heads * c.headDim * 2 + c.dim * c.kvHeads * c.headDim * 2; // Wq, Wo, Wk, Wv
  const expert = (c.gated ? 3 : 2) * c.dim * c.hidden;
  const router = c.experts > 1 ? c.dim * c.experts : 0;
  const perLayerTotal = attn + expert * c.experts + router;
  const perLayerActive = attn + expert * c.topK + router;
  const embed = c.vocab * c.dim;
  return {
    attn, expert, router, embed,
    perLayerTotal, perLayerActive,
    /** Blocos + tabela de entrada + matriz de saída separada. */
    total: perLayerTotal * c.layers + 2 * embed,
    active: perLayerActive * c.layers + 2 * embed,
    ffnShare: (expert * c.experts) / perLayerTotal,
  };
}

/** Bytes do cache KV por token: 2 (K e V) × camadas × cabeças de KV × dimensão por cabeça × bytes por número. */
export const kvBytesPerToken = (layers: number, kvHeads: number, headDim: number, bytes: number) => 2 * layers * kvHeads * headDim * bytes;

// ---------- mistura de especialistas ----------

/** Pontuações do roteador para cada token (determinísticas, nossas) e a escolha top-k. */
export function route(tokens: string[], experts: number, k: number, seed = 3) {
  return tokens.map((t) => {
    let h = seed;
    for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
    const r = rng(h);
    const logits = Array.from({ length: experts }, () => r.normal() * 1.5);
    const order = logits.map((l, i) => [l, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
    const chosen = order.slice(0, k);
    const gates = softmax(chosen.map((i) => logits[i]));
    return { token: t, logits, chosen, gates };
  });
}

/** Capacidade por especialista (Switch): (tokens / especialistas) × fator; quem passa disso é descartado na camada. */
export function capacity(choices: number[][], experts: number, factor: number) {
  const tokens = choices.length;
  const cap = Math.floor((tokens / experts) * factor);
  const load = Array(experts).fill(0);
  const dropped: number[] = [];
  choices.forEach((ch, t) => {
    let kept = false;
    for (const e of ch) {
      if (load[e] < cap) {
        load[e]++;
        kept = true;
      }
    }
    if (!kept) dropped.push(t);
  });
  return { cap, load, dropped };
}
