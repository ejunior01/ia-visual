/**
 * Busca vetorial exata e aproximada, e custo de imagens.
 *
 * Fontes:
 * - HNSW: Malkov & Yashunin, arXiv:1603.09320. Aqui está a base dele, um grafo navegável de UMA camada (NSW):
 *   cada ponto liga-se aos M vizinhos mais próximos já inseridos; a busca é gulosa, com uma lista de candidatos
 *   de tamanho ef (o mesmo papel de ef_search no pgvector e efSearch no Faiss). O HNSW acrescenta as camadas.
 * - Tokens de imagem: https://platform.claude.com/docs/en/build-with-claude/vision
 *   "An image, therefore, costs ⌈width / 28⌉ × ⌈height / 28⌉ visual tokens."
 */
import { rng } from './text';

export type P2 = [number, number];

export function makePoints(n = 500, seed = 7): P2[] {
  const r = rng(seed);
  const centers: P2[] = [[0.25, 0.3], [0.7, 0.25], [0.5, 0.7], [0.15, 0.8], [0.85, 0.75]];
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) pts.push([0.03 + r() * 0.94, 0.03 + r() * 0.94]);
    else {
      const c = centers[i % centers.length];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.16;
      pts.push([Math.min(0.98, Math.max(0.02, c[0] + Math.cos(a) * d)), Math.min(0.98, Math.max(0.02, c[1] + Math.sin(a) * d))]);
    }
  }
  return pts;
}

export const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Grafo NSW: cada ponto novo liga-se (nos dois sentidos) aos M mais próximos entre os já inseridos.
 * Como no HNSW, cada nó tem um limite de ligações (aqui, 2·M, uma escolha nossa); quando passa, ficam as
 * mais próximas.
 */
export function buildGraph(pts: P2[], m: number, maxDeg = 2 * m): number[][] {
  const g: number[][] = pts.map(() => []);
  const prune = (j: number) => {
    if (g[j].length > maxDeg) g[j] = g[j].sort((a, b) => dist(pts[j], pts[a]) - dist(pts[j], pts[b])).slice(0, maxDeg);
  };
  for (let i = 1; i < pts.length; i++) {
    const near = Array.from({ length: i }, (_, j) => j)
      .sort((a, b) => dist(pts[i], pts[a]) - dist(pts[i], pts[b]))
      .slice(0, m);
    for (const j of near) {
      g[i].push(j);
      g[j].push(i);
      prune(j);
    }
  }
  return g;
}

export function exactKnn(pts: P2[], q: P2, k: number): number[] {
  return pts.map((_, i) => i).sort((a, b) => dist(q, pts[a]) - dist(q, pts[b])).slice(0, k);
}

/** Busca gulosa com lista de tamanho ef, como na busca de uma camada do HNSW. */
export function graphSearch(pts: P2[], g: number[][], q: P2, ef: number, k: number, entry = 0) {
  const visited = new Set<number>([entry]);
  const d = (i: number) => dist(q, pts[i]);
  let cand: number[] = [entry];
  let res: number[] = [entry];
  const path: number[] = [entry];
  while (cand.length) {
    cand.sort((a, b) => d(a) - d(b));
    const c = cand.shift()!;
    const worst = res.reduce((w, i) => Math.max(w, d(i)), 0);
    if (d(c) > worst && res.length >= ef) break;
    for (const n of g[c]) {
      if (visited.has(n)) continue;
      visited.add(n);
      const w2 = res.reduce((w, i) => Math.max(w, d(i)), 0);
      if (res.length < ef || d(n) < w2) {
        cand.push(n);
        res.push(n);
        path.push(n);
        if (res.length > ef) {
          res.sort((a, b) => d(a) - d(b));
          res = res.slice(0, ef);
        }
      }
    }
  }
  res.sort((a, b) => d(a) - d(b));
  return { ids: res.slice(0, k), visited: [...visited], evaluated: visited.size };
}

export function recall(found: number[], truth: number[]) {
  const t = new Set(truth);
  return found.filter((i) => t.has(i)).length / truth.length;
}

export const QUERIES: { id: string; l: string; p: P2 }[] = [
  { id: 'a', l: 'consulta A', p: [0.72, 0.28] },
  { id: 'b', l: 'consulta B', p: [0.48, 0.66] },
  { id: 'c', l: 'consulta C', p: [0.12, 0.82] },
  { id: 'd', l: 'consulta D', p: [0.9, 0.8] },
];

// ---------------------------------------------------------------- imagens

export const PATCH = 28;
export const imageTokens = (w: number, h: number) => Math.ceil(w / PATCH) * Math.ceil(h / PATCH);
export const MAX_SIDE = 8000;

export const IMG_PRESETS: { id: string; l: string; w: number; h: number }[] = [
  { id: 'tela', l: 'captura de tela 1920×1080', w: 1920, h: 1080 },
  { id: 'nota', l: 'nota fiscal 800×1200', w: 800, h: 1200 },
  { id: 'icone', l: 'ícone 200×200', w: 200, h: 200 },
  { id: 'foto', l: 'foto 1000×1000', w: 1000, h: 1000 },
];

/** As quatro consultas de uma vez: o pior recall@k e o maior número de distâncias calculadas. */
export function annStats(pts: P2[], g: number[][], ef: number, k = 10) {
  const per = QUERIES.map((q) => {
    const r = graphSearch(pts, g, q.p, Math.max(ef, k), k);
    return { id: q.id, recall: recall(r.ids, exactKnn(pts, q.p, k)), evaluated: r.evaluated };
  });
  return { per, minRecall: Math.min(...per.map((x) => x.recall)), maxEvaluated: Math.max(...per.map((x) => x.evaluated)) };
}
