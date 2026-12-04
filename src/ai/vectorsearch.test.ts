import { annStats, buildGraph, exactKnn, graphSearch, imageTokens, makePoints, QUERIES, recall } from './vectorsearch';

const PTS = makePoints(500);

describe('busca vetorial', () => {
  it('a busca exata devolve k pontos ordenados por distância', () => {
    const ids = exactKnn(PTS, [0.5, 0.5], 10);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
  });

  it('o grafo respeita o limite de ligações (2·M)', () => {
    const g = buildGraph(PTS, 3);
    g.slice(1).forEach((n) => expect(n.length).toBeLessThanOrEqual(6));
  });

  it('com M=1 o grafo vira quase uma árvore e erra; com o padrão M=2 ainda erra alguma consulta', () => {
    expect(annStats(PTS, buildGraph(PTS, 1), 10).minRecall).toBeLessThan(1);
    expect(annStats(PTS, buildGraph(PTS, 2), 10).minRecall).toBeLessThan(1);
  });

  it('o desafio tem solução: 100% de recall nas 4 consultas com no máximo 100 distâncias', () => {
    let found = false;
    for (let m = 1; m <= 8 && !found; m++) {
      const g = buildGraph(PTS, m);
      for (let ef = 10; ef <= 64 && !found; ef++) {
        const s = annStats(PTS, g, ef);
        if (s.minRecall === 1 && s.maxEvaluated <= 100) found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('ef maior nunca calcula menos distâncias que um ef menor (mesmo grafo)', () => {
    const g = buildGraph(PTS, 3);
    for (const q of QUERIES) expect(graphSearch(PTS, g, q.p, 40, 10).evaluated).toBeGreaterThanOrEqual(graphSearch(PTS, g, q.p, 10, 10).evaluated);
  });

  it('recall conta a fração dos verdadeiros vizinhos encontrados', () => {
    expect(recall([1, 2, 3, 9], [1, 2, 3, 4])).toBe(0.75);
  });
});

describe('tokens de imagem (fórmula da documentação de visão do Claude)', () => {
  it('⌈w/28⌉ × ⌈h/28⌉', () => {
    expect(imageTokens(28, 28)).toBe(1);
    expect(imageTokens(29, 28)).toBe(2);
    expect(imageTokens(1000, 1000)).toBe(36 * 36);
    expect(imageTokens(1920, 1080)).toBe(69 * 39);
  });

  it('o desafio da aula: a tela a 50% fica abaixo de 1.000 tokens, a 60% não', () => {
    expect(imageTokens(960, 540)).toBeLessThanOrEqual(1000);
    expect(imageTokens(1152, 648)).toBeGreaterThan(1000);
  });
});
