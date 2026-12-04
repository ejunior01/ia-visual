import { describe, expect, it } from 'vitest';
import { ARCHS, attention, capacity, dot, kvBytesPerToken, layerNorm, paramCount, rmsNorm, ropeDecay, ropeScore, route, scaleDemo, sinusoidal, softmax } from './arch';

describe('contas de arquitetura do M2', () => {
  it('atenção: linhas somam 1 e a máscara zera o futuro', () => {
    const Q = [[1, 0], [0.5, 1], [1, 1]];
    const a = attention(Q, Q, Q, true);
    a.weights.forEach((r) => expect(r.reduce((x, y) => x + y, 0)).toBeCloseTo(1));
    expect(a.weights[0]).toEqual([1, 0, 0]);
    expect(a.weights[1][2]).toBe(0);
    expect(softmax([-Infinity, 0])).toEqual([0, 1]);
  });

  it('sem a divisão por √d a softmax satura quando d cresce', () => {
    const small = scaleDemo(4), big = scaleDemo(1024);
    expect(big.maxPlain).toBeGreaterThan(0.95);
    expect(big.maxScaled).toBeLessThan(0.7);
    expect(big.sd).toBeGreaterThan(small.sd * 5);
  });

  it('senoidal e RoPE: o produto escalar depende só da distância', () => {
    const pd = (a: number, b: number) => dot(sinusoidal(a, 64), sinusoidal(b, 64));
    expect(pd(10, 13)).toBeCloseTo(pd(40, 43), 9);
    const q = [1, 0.5, -0.3, 0.8, 0.2, -0.6, 0.4, 0.9], k = [0.3, -0.2, 0.7, 0.1, -0.5, 0.6, 0.2, -0.4];
    expect(ropeScore(q, 5, k, 2)).toBeCloseTo(ropeScore(q, 105, k, 102), 9);
    expect(ropeDecay(0)).toBeCloseTo(1);
    expect(ropeDecay(1024)).toBeLessThan(ropeDecay(16));
  });

  it('LayerNorm ignora deslocamento; RMSNorm não; as duas ignoram escala', () => {
    const x = [2, -1, 0.5, 3];
    const shift = x.map((v) => v + 3), scale = x.map((v) => v * 4);
    layerNorm(shift).forEach((v, i) => expect(v).toBeCloseTo(layerNorm(x)[i], 4));
    expect(rmsNorm(shift)[1]).not.toBeCloseTo(rmsNorm(x)[1], 2);
    rmsNorm(scale).forEach((v, i) => expect(v).toBeCloseTo(rmsNorm(x)[i], 4));
  });

  it('contagem de parâmetros bate com os papers: Mistral ≈ 7B, Mixtral ≈ 47B / 13B', () => {
    const mistral = paramCount(ARCHS[1]), mixtral = paramCount(ARCHS[2]);
    expect(mistral.total / 1e9).toBeCloseTo(7.24, 1);
    expect(Math.round(mixtral.total / 1e9)).toBe(47);
    expect(Math.round(mixtral.active / 1e9)).toBe(13);
  });

  it('cache KV: OPT-13B ≈ 800 KB por token (vLLM), Mistral 7B = 128 KiB', () => {
    expect(kvBytesPerToken(40, 1, 5120, 2) / 1000).toBeCloseTo(819.2, 1);
    expect(kvBytesPerToken(32, 8, 128, 2)).toBe(128 * 1024);
  });

  it('roteamento top-k e capacidade', () => {
    const r = route(['a', 'b', 'c', 'd'], 8, 2);
    r.forEach((t) => {
      expect(t.chosen).toHaveLength(2);
      expect(t.gates.reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    });
    expect(capacity([[0], [0], [0], [1]], 2, 1).dropped).toEqual([2]);
    expect(capacity([[0], [0], [0], [1]], 2, 2).dropped).toEqual([]);
  });
});
