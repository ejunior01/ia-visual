/** Utilidades de texto compartilhadas pelos laboratórios. */

export function stripAccents(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const STOP = new Set(
  'a o as os um uma uns umas de da do das dos e é em no na nos nas por para pra com sem que se ao aos à às ou como meu minha meus minhas seu sua seus suas eu voce você me te lhe isso esse essa este esta qual quais quanto quantos quantas posso pode podem ser ter tem foi era mais muito ja já nao não sim the of to and is in on for'
    .split(' ')
    .map(stripAccents),
);

/** Palavras normalizadas (minúsculas, sem acento), sem stopwords. */
export function terms(s: string): string[] {
  return stripAccents(s.toLowerCase())
    .split(/[^a-z0-9-]+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w && !STOP.has(w));
}

/** Estimativa grosseira de tokens: ~4 caracteres por token (bom o bastante para ordens de grandeza). */
export function approxTokens(s: string) {
  return Math.max(1, Math.round(s.length / 4));
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmt = (n: number, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export function fmtBytes(bytes: number) {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${fmt(gb, gb < 10 ? 1 : 0)} GB`;
  const mb = bytes / 1024 ** 2;
  if (mb >= 1) return `${fmt(mb, mb < 10 ? 1 : 0)} MB`;
  return `${fmt(bytes / 1024, 1)} KB`;
}

export function fmtBig(n: number) {
  if (n >= 1e12) return `${fmt(n / 1e12, 1)} tri`;
  if (n >= 1e9) return `${fmt(n / 1e9, 1)} bi`;
  if (n >= 1e6) return `${fmt(n / 1e6, 1)} mi`;
  if (n >= 1e3) return `${fmt(n / 1e3, 1)} mil`;
  return fmt(n);
}
