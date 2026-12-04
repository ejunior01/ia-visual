/**
 * Byte Pair Encoding de brinquedo, em caracteres. O espaço antes de uma palavra vira "▁"
 * (como no SentencePiece), então "▁gato" e "gato" são tokens diferentes.
 * O treino junta, a cada rodada, o par vizinho mais frequente.
 */

export const BPE_CORPUS = `O modelo lê tokens e prevê o próximo token. Tokens são pedaços de texto: palavras inteiras, partes de palavras ou sinais.
Palavras comuns viram um token só; palavras raras são quebradas em vários pedaços. O tokenizador aprende os pedaços mais frequentes do corpus.
O modelo não vê letras, vê números de tokens. Por isso contar letras e inverter palavras é difícil para um modelo de linguagem.
Os modelos são treinados com textos da internet, livros e código. Os modelos aprendem padrões da língua e prevêem a próxima palavra.
O contexto do modelo é medido em tokens, e o preço também. Textos em português costumam gastar mais tokens que textos em inglês.`;

export const SPACE = '▁';

export function splitWords(text: string): string[] {
  // mantém o espaço como prefixo; pontuação vira palavra própria
  const out: string[] = [];
  const re = /(\s*)([\p{L}\p{M}]+|\d|[^\s\p{L}\p{M}\d])/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push((m[1] ? SPACE : '') + m[2]);
  return out;
}

export type Merge = [string, string];

export function trainBPE(corpus: string, numMerges: number): Merge[] {
  const freq = new Map<string, number>();
  for (const w of splitWords(corpus)) freq.set(w, (freq.get(w) ?? 0) + 1);
  let vocab = [...freq.entries()].map(([w, c]) => ({ syms: [...w], c }));
  const merges: Merge[] = [];
  for (let n = 0; n < numMerges; n++) {
    const pairs = new Map<string, number>();
    for (const { syms, c } of vocab)
      for (let i = 0; i < syms.length - 1; i++) {
        const k = syms[i] + '\u0000' + syms[i + 1];
        pairs.set(k, (pairs.get(k) ?? 0) + c);
      }
    let best = '';
    let bestC = 1;
    for (const [k, c] of pairs) if (c > bestC || (c === bestC && best && k < best)) { best = k; bestC = c; }
    if (!best) break;
    const [a, b] = best.split('\u0000') as Merge;
    merges.push([a, b]);
    vocab = vocab.map(({ syms, c }) => ({ syms: applyMerge(syms, a, b), c }));
  }
  return merges;
}

function applyMerge(syms: string[], a: string, b: string) {
  const out: string[] = [];
  for (let i = 0; i < syms.length; i++) {
    if (i < syms.length - 1 && syms[i] === a && syms[i + 1] === b) {
      out.push(a + b);
      i++;
    } else out.push(syms[i]);
  }
  return out;
}

export function encode(text: string, merges: Merge[]): string[] {
  const out: string[] = [];
  for (const w of splitWords(text)) {
    let syms = [...w];
    for (const [a, b] of merges) {
      if (syms.length < 2) break;
      syms = applyMerge(syms, a, b);
    }
    out.push(...syms);
  }
  return out;
}

/** Id estável por token (para mostrar "o modelo vê números"). */
export function tokenId(tok: string) {
  let h = 2166136261;
  for (const ch of tok) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return (h >>> 0) % 50000;
}
