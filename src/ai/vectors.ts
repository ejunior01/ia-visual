/**
 * Embeddings de brinquedo com eixos interpretáveis, para enxergar geometria.
 * Em modelos reais os eixos não têm nome e há centenas ou milhares de dimensões.
 */

export const DIMS = ['realeza', 'masculino', 'animal', 'comida', 'tecnologia', 'jovem'] as const;

export const WORDS: Record<string, number[]> = {
  rei: [0.95, 0.9, 0, 0, 0, 0.05],
  rainha: [0.95, -0.9, 0, 0, 0, 0.05],
  príncipe: [0.8, 0.85, 0, 0, 0, 0.8],
  princesa: [0.8, -0.85, 0, 0, 0, 0.8],
  homem: [0.05, 0.9, 0.05, 0, 0, 0.05],
  mulher: [0.05, -0.9, 0.05, 0, 0, 0.05],
  menino: [0.03, 0.85, 0.05, 0, 0, 0.85],
  menina: [0.03, -0.85, 0.05, 0, 0, 0.85],
  cachorro: [0, 0.1, 0.95, 0.05, 0, 0.1],
  gato: [0, 0, 0.95, 0.05, 0, 0.1],
  filhote: [0, 0, 0.85, 0.05, 0, 0.9],
  leão: [0.35, 0.2, 0.95, 0, 0, 0.05],
  maçã: [0, 0, 0.02, 0.95, 0.05, 0],
  pão: [0, 0, 0, 0.95, 0, 0],
  queijo: [0, 0, 0.08, 0.9, 0, 0],
  computador: [0, 0, 0, 0, 0.95, 0],
  GPU: [0, 0, 0, 0, 0.98, 0],
  servidor: [0, 0.05, 0, 0, 0.92, 0],
  teclado: [0, 0, 0, 0, 0.85, 0],
};

export const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
export const norm = (a: number[]) => Math.sqrt(dot(a, a));
export const cosine = (a: number[], b: number[]) => {
  const d = norm(a) * norm(b);
  return d ? dot(a, b) / d : 0;
};
export const add = (a: number[], b: number[]) => a.map((x, i) => x + b[i]);
export const sub = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);

/** Vizinhos mais próximos por cosseno. */
export function nearest(v: number[], exclude: string[] = [], k = 5) {
  return Object.entries(WORDS)
    .filter(([w]) => !exclude.includes(w))
    .map(([w, e]) => ({ word: w, sim: cosine(v, e) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, k);
}

/** a − b + c (ex.: rei − homem + mulher). */
export function analogy(a: string, b: string, c: string) {
  const v = add(sub(WORDS[a], WORDS[b]), WORDS[c]);
  return nearest(v, [a, b, c], 3);
}

/** PCA em 2D por iteração de potência (para o gráfico). */
export function pca2(vectors: number[][]): { points: [number, number][]; explained: number } {
  const n = vectors.length;
  const d = vectors[0].length;
  const mean = Array.from({ length: d }, (_, j) => vectors.reduce((s, v) => s + v[j], 0) / n);
  const X = vectors.map((v) => v.map((x, j) => x - mean[j]));
  const cov = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0) / n));
  const totalVar = cov.reduce((s, r, i) => s + r[i], 0);
  const comps: number[][] = [];
  const lambdas: number[] = [];
  let C = cov.map((r) => [...r]);
  for (let c = 0; c < 2; c++) {
    let v = Array.from({ length: d }, (_, i) => 1 / (i + 1 + c));
    for (let it = 0; it < 200; it++) {
      const w = C.map((r) => dot(r, v));
      const nv = norm(w) || 1;
      v = w.map((x) => x / nv);
    }
    const lambda = dot(v, C.map((r) => dot(r, v)));
    comps.push(v);
    lambdas.push(lambda);
    C = C.map((r, i) => r.map((x, j) => x - lambda * v[i] * v[j]));
  }
  return {
    points: X.map((r) => [dot(r, comps[0]), dot(r, comps[1])] as [number, number]),
    explained: totalVar ? (lambdas[0] + lambdas[1]) / totalVar : 0,
  };
}

// ---------- atenção ----------

export function softmax(xs: number[]) {
  const finite = xs.filter((x) => Number.isFinite(x));
  const max = finite.length ? Math.max(...finite) : 0;
  const ex = xs.map((x) => (Number.isFinite(x) ? Math.exp(x - max) : 0));
  const s = ex.reduce((a, b) => a + b, 0) || 1;
  return ex.map((e) => e / s);
}

/** Atenção de produto escalar escalonado: softmax(QKᵀ/√d) · V, com máscara causal opcional. */
export function attention(Q: number[][], K: number[][], V: number[][], causal = false) {
  const d = Q[0].length;
  const weights = Q.map((q, i) => softmax(K.map((k, j) => (causal && j > i ? -Infinity : dot(q, k) / Math.sqrt(d)))));
  const out = weights.map((w) => V[0].map((_, c) => w.reduce((s, wj, j) => s + wj * V[j][c], 0)));
  return { weights, out };
}

export const ATT_TOKENS = ['O', 'gato', 'subiu', 'no', 'muro', 'porque', 'ele', 'estava', 'assustado'];

/**
 * Cabeças com "papéis" escritos à mão. Cada regra devolve um escore bruto (logit) de i para j.
 * Em modelos treinados esses papéis emergem sozinhos e quase nunca são tão limpos.
 */
export const HEADS: { id: string; name: string; about: string; score: (i: number, j: number) => number }[] = [
  {
    id: 'prev',
    name: 'token anterior',
    about: 'Olha para quem veio logo antes. Cabeças assim aparecem cedo no treino e ajudam a copiar padrões.',
    score: (i, j) => (j === i - 1 ? 4 : j === i ? 1 : 0),
  },
  {
    id: 'coref',
    name: 'correferência',
    about: 'Liga pronomes e adjetivos ao substantivo a que se referem: "ele" e "assustado" olham para "gato".',
    score: (i, j) => {
      const t = ATT_TOKENS;
      if ((t[i] === 'ele' || t[i] === 'assustado' || t[i] === 'estava') && t[j] === 'gato') return 4.5;
      if (t[i] === 'ele' && t[j] === 'muro') return 1.6;
      return j === i ? 1 : 0;
    },
  },
  {
    id: 'syntax',
    name: 'verbo → sujeito/lugar',
    about: 'Verbos procuram quem faz a ação e onde. "subiu" olha para "gato" e "muro".',
    score: (i, j) => {
      const t = ATT_TOKENS;
      if (t[i] === 'subiu' && t[j] === 'gato') return 3.5;
      if (t[i] === 'muro' && (t[j] === 'subiu' || t[j] === 'no')) return 2.5;
      if (t[i] === 'estava' && t[j] === 'ele') return 3;
      return j === i ? 0.8 : 0;
    },
  },
];

export function headWeights(headId: string, causal: boolean) {
  const h = HEADS.find((x) => x.id === headId) ?? HEADS[0];
  const n = ATT_TOKENS.length;
  return Array.from({ length: n }, (_, i) => softmax(Array.from({ length: n }, (_, j) => (causal && j > i ? -Infinity : h.score(i, j)))));
}
