/** Contas de treino e inferência: LoRA, memória, quantização, decodificação especulativa, DPO. */
import { rng } from './text';

// ---------- LoRA ----------

/** Parâmetros treináveis de uma matriz d×k: completa vs. LoRA de posto r (B: d×r, A: r×k). */
export function loraParams(d: number, k: number, r: number) {
  const full = d * k;
  const lora = r * (d + k);
  return { full, lora, ratio: lora / full };
}

/**
 * Parâmetros de LoRA para um modelo tipo Llama: matrizes por camada com as dimensões típicas.
 * targets: quais projeções recebem adaptadores.
 */
export function modelLora(hidden: number, inter: number, layers: number, r: number, targets: { attn: boolean; mlp: boolean }) {
  const mats: [number, number][] = [];
  if (targets.attn) mats.push([hidden, hidden], [hidden, hidden], [hidden, hidden], [hidden, hidden]); // q k v o
  if (targets.mlp) mats.push([hidden, inter], [hidden, inter], [inter, hidden]); // gate up down
  const per = mats.reduce((a, [d, k]) => a + r * (d + k), 0);
  return per * layers;
}

export type Method = 'full' | 'lora' | 'qlora';

/**
 * Memória aproximada para treinar (GB) um modelo de N bilhões de parâmetros.
 * full: a conta do guia de memória do Hugging Face para precisão mista com AdamW:
 *   pesos 6 bytes/param (fp16 + cópia fp32) + estados do Adam 8 + gradientes fp32 4 = 18 bytes/param.
 * lora: pesos congelados bf16 (2 bytes/param) + adaptadores treinados com a mesma conta de 18 bytes.
 * qlora: pesos em 4 bits (~0,55 byte/param com escalas) + adaptadores.
 * Ativações não entram (dependem de lote e sequência).
 */
/** Bytes por parâmetro no treino completo em precisão mista com AdamW (Hugging Face, model memory anatomy). */
export const BYTES_FULL = 6 + 8 + 4;

export function trainMemoryGB(paramsB: number, method: Method, loraParamsM = 40) {
  const P = paramsB * 1e9;
  const adapters = loraParamsM * 1e6 * BYTES_FULL;
  const bytes = method === 'full' ? P * BYTES_FULL : method === 'lora' ? P * 2 + adapters : P * 0.55 + adapters;
  return bytes / 1e9;
}

// ---------- memória de inferência ----------

export const BITS: Record<string, number> = { FP32: 32, 'BF16': 16, INT8: 8, '4 bits': 4.5 };

export function weightsGB(paramsB: number, bits: number) {
  return (paramsB * 1e9 * bits) / 8 / 1e9;
}

/** Cache KV: 2 (K e V) × camadas × cabeças KV × dim. da cabeça × tokens × lote × bytes. */
export function kvCacheGB(layers: number, kvHeads: number, headDim: number, tokens: number, batch: number, bytes = 2) {
  return (2 * layers * kvHeads * headDim * tokens * batch * bytes) / 1e9;
}

// ---------- quantização ----------

export function absmax(xs: number[], bits: number) {
  const qmax = 2 ** (bits - 1) - 1;
  const m = Math.max(...xs.map(Math.abs)) || 1;
  const scale = qmax / m;
  const q = xs.map((x) => Math.round(x * scale));
  const deq = q.map((v) => v / scale);
  return { q, deq, scale, mse: mse(xs, deq) };
}

export function zeroPoint(xs: number[], bits: number) {
  const levels = 2 ** bits - 1;
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const scale = levels / (hi - lo || 1);
  const zp = Math.round(-lo * scale) - 2 ** (bits - 1);
  const q = xs.map((x) => Math.max(-(2 ** (bits - 1)), Math.min(2 ** (bits - 1) - 1, Math.round(x * scale + zp))));
  const deq = q.map((v) => (v - zp) / scale);
  return { q, deq, scale, zp, mse: mse(xs, deq) };
}

export function mse(a: number[], b: number[]) {
  return a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length;
}

/** Pesos de exemplo: quase todos pequenos, com um outlier (o problema clássico do absmax). */
export function sampleWeights(outlier: boolean, n = 16, seed = 7) {
  const r = rng(seed);
  const w = Array.from({ length: n }, () => Math.round(((r() + r() + r()) / 1.5 - 1) * 0.8 * 1000) / 1000);
  if (outlier) w[5] = 6.4;
  return w;
}

// ---------- decodificação especulativa ----------

/** Tokens esperados por passo do modelo grande, com k rascunhos e taxa de aceitação α (Leviathan et al., 2023). */
export function expectedTokens(alpha: number, k: number) {
  if (alpha >= 1) return k + 1;
  return (1 - alpha ** (k + 1)) / (1 - alpha);
}

/** Aceleração ideal: tokens por passo ÷ custo do passo (1 do grande + k·c do rascunho). */
export function speedup(alpha: number, k: number, c: number) {
  return expectedTokens(alpha, k) / (1 + k * c);
}

export interface SpecRound { proposed: string[]; accepted: number; bonus: string }

export function simulateSpeculative(target: string[], alpha: number, k: number, seed: number): SpecRound[] {
  const r = rng(seed);
  const rounds: SpecRound[] = [];
  let pos = 0;
  while (pos < target.length) {
    const proposed = target.slice(pos, pos + k);
    let accepted = 0;
    while (accepted < proposed.length && r() < alpha) accepted++;
    const bonusIdx = pos + accepted;
    const bonus = target[bonusIdx] ?? '';
    rounds.push({ proposed: proposed.map((t, i) => (i < accepted ? t : i === accepted ? `✗${altWord(r)}` : '…')), accepted, bonus });
    pos = bonusIdx + 1;
  }
  return rounds;
}

const ALT = ['então', 'muito', 'isso', 'também', 'agora', 'aqui'];
const altWord = (r: () => number) => ALT[Math.floor(r() * ALT.length)];

// ---------- preferência ----------

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Perda DPO de um par: −log σ(β·[(logπ(yw) − logref(yw)) − (logπ(yl) − logref(yl))]). */
export function dpoLoss(beta: number, piW: number, refW: number, piL: number, refL: number) {
  const margin = beta * ((piW - refW) - (piL - refL));
  return { margin, loss: -Math.log(sigmoid(margin)), pChosen: sigmoid(margin) };
}

/** Vantagens do GRPO: recompensas do grupo normalizadas (r − média) / desvio. */
export function grpoAdvantages(rewards: number[]) {
  const mean = rewards.reduce((a, b) => a + b, 0) / rewards.length;
  const sd = Math.sqrt(rewards.reduce((a, r) => a + (r - mean) ** 2, 0) / rewards.length) || 1;
  return rewards.map((r) => (r - mean) / sd);
}
