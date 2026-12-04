/**
 * Confere as citações literais do curso contra as fontes.
 *
 * Para cada aula, pega todo trecho em inglês entre aspas retas ("...") fora de blocos de código nos textos dos passos, nos desafios, nas dicas e nos quizzes,
 * baixa as páginas listadas em `refs` da aula e falha se algum trecho não aparece em nenhuma delas.
 *
 * - Páginas de docs que servem markdown (code.claude.com, platform.claude.com) são baixadas na versão `.md`.
 * - `[...]` e `[es]` dentro de uma citação marcam corte ou ajuste editorial: cada pedaço entre eles é procurado separadamente.
 * - Comparação: sem maiúsculas, aspas curvas viram retas, markdown e HTML são removidos, espaços são normalizados.
 *
 * Uso: npm run check:quotes [-- --soft]   (--soft: erro de rede só avisa, não falha)
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODULES } from '../src/course/course';
import { RES } from '../src/course/resources';

/**
 * Citações dos textos de tópico do roadmap.sh. O site não serve esses textos por URL própria; eles vivem no repositório do roadmap.
 * Com ROADMAP_DIR apontando para um clone do repositório (o CI faz um clone parcial), o script lê do disco; sem ele, tenta o raw do GitHub.
 */
const ROADMAP_RAW = 'https://raw.githubusercontent.com/kamranahmedse/developer-roadmap/master/';
const ROADMAP_TOPICS: Record<string, string> = {
  'a theoretical form of intelligence': 'roadmaps/ai-engineer/content/ai-vs-agi@5QdihE1lLpMc3DFrGy46M.md',
  'reduc[es] the amount of data and computation required to train a new model from scratch': 'roadmaps/ai-engineer/content/pre-trained-models@d7fzv_ft12EopsQdmEsel.md',
  'both visual and audio content': 'roadmaps/ai-engineer/content/video-understanding@TxaZCtTCTUfwCxAJ2pmND.md',
  'limited to the knowledge present in the training data': 'roadmaps/ai-engineer/content/rag-vs-fine-tuning@qlBEXrbV88e_wAGRwO9hW.md',
  "you don't have to necessarily learn and use them": 'roadmaps/ai-engineer/content/using-sdks-directly@WZVW8FQu6LyspSKm1C_sl.md',
  'While fine-tuning is ideal for specialized, static tasks, RAG is better suited for dynamic tasks that require real-time, fact-based responses.': 'roadmaps/ai-engineer/content/rag-vs-fine-tuning@qlBEXrbV88e_wAGRwO9hW.md',
  'intern with root access': 'roadmaps/claude-code/content/security-best-practices@WVrC8-nf8xn1jckCHO3h4.md',
  'often [...] minimal manual code review': 'roadmaps/claude-code/content/what-is-vibe-coding@SKkeuO_5B18AbxlNGeazN.md',
  'imbalanced training data, flawed assumptions, or biased algorithms': 'roadmaps/ai-engineer/content/bias-and-fairness@lhIU0ulpvDAn1Xc3ooYz_.md',
};

/** Trechos entre aspas que não são citações de fonte (exemplos nossos de prompt, nomes de campo etc.). */
const NOT_QUOTES = new Set<string>([
  'Find and fix the bug in auth.py',
  'summarize these recent commits',
  'Summarize this project',
  'use a subagent to investigate how our auth system handles token refresh',
  'What is the capital of France?',
  'why is the sky blue?',
  'Building effective agents',
  'Busca + conta',
  '400 Bad Request',
  'verbo → sujeito/lugar',
  'diga a confirmar',
  'mover as duas +10',
]);

// Português: palavras que não existem em inglês, ou acentos
const PT = /\b(o|de|que|não|para|um|uma|da|dos|das|os|com|seu|sua|você|ou|na|em|pela|pelo|este|esta|pois|depois|nunca|rode|mais|sem|deve)\b|[ãõçáéíóúâêôà]/i;

/** Trecho entre aspas que deve estar na fonte: três palavras ou mais, nada de português, nada que pareça código. */
export function isSourceQuote(q: string): boolean {
  if (NOT_QUOTES.has(q)) return false;
  if (q.trim().split(/\s+/).length < 3) return false;
  if (PT.test(q)) return false;
  if (/^[^A-Za-z0-9$`]/.test(q) || /=|^\w+\(/.test(q)) return false;
  return true;
}

export function normalize(s: string): string {
  return s
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;|&#34;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/<\/?[a-z][^<>\n]{0,60}>/gi, ' ') // de novo: tags que vinham escapadas (&lt;system&gt;) saem dos dois lados
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links markdown
    .replace(/^[ \t]*(>[ \t]?)+/gm, '') // blocos de citação em markdown
    .replace(/[\u200b-\u200d\ufeff]/g, '') // caracteres invisíveis
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[`*]/g, '')
    .replace(/\\([_\-.*`])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?)])/g, '$1').replace(/\( /g, '(') // espaço que sobra de tags removidas antes de pontuação
    .toLowerCase()
    .trim();
}

/** Pedaços que precisam aparecer, na ordem, separados por cortes editoriais entre colchetes. */
export function fragments(q: string): string[] {
  return q.split(/\[[^\]]*\]/).map((f) => normalize(f).replace(/^[\s.,;:]+|[\s.,;:]+$/g, '')).filter((f) => f.length > 0);
}

export function contains(page: string, q: string): boolean {
  let from = 0;
  for (const f of fragments(q)) {
    const i = page.indexOf(f, from);
    if (i < 0) return false;
    from = i + f.length;
  }
  return true;
}

function fetchUrl(url: string): string {
  const u = new URL(url);
  const blob = u.hostname === 'github.com' && u.pathname.match(/^\/([^/]+\/[^/]+)\/blob\/(.+)$/);
  if (blob) return `https://raw.githubusercontent.com/${blob[1]}/${blob[2]}`;
  if ((u.hostname === 'code.claude.com' || u.hostname === 'platform.claude.com') && !u.pathname.endsWith('.md')) {
    u.hash = '';
    u.pathname = u.pathname.replace(/\/$/, '') + '.md';
  }
  return u.toString();
}

const cache = new Map<string, Promise<string>>();
function load(url: string): Promise<string> {
  const dir = process.env.ROADMAP_DIR;
  if (dir && url.startsWith(ROADMAP_RAW)) {
    const rel = url.slice(ROADMAP_RAW.length);
    // o repositório já guardou os roadmaps em src/data/roadmaps; aceita os dois lugares
    const file = [join(dir, rel), join(dir, 'src/data', rel)].find((f) => existsSync(f));
    return file ? Promise.resolve(normalize(readFileSync(file, 'utf8'))) : Promise.reject(new Error(`${rel}: não está em ${dir}`));
  }
  const target = fetchUrl(url);
  if (!cache.has(target)) {
    cache.set(target, (async () => {
      let last: unknown;
      for (let i = 0; i < 3; i++) {
        try {
          const r = await fetch(target, { headers: { 'user-agent': 'ia-visual-quote-check' }, redirect: 'follow', signal: AbortSignal.timeout(30_000) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          let text = await r.text();
          // a página /abs do arXiv só tem o resumo; o texto completo fica em /html (quando existe)
          const arxiv = target.match(/^https:\/\/arxiv\.org\/abs\/(.+)$/);
          if (arxiv) {
            const full = await fetch(`https://arxiv.org/html/${arxiv[1]}`, { redirect: 'follow', signal: AbortSignal.timeout(30_000) }).catch(() => null);
            if (full?.ok) text += ' ' + (await full.text());
          }
          return normalize(text);
        } catch (e) {
          last = e;
          await new Promise((res) => setTimeout(res, 1000 * (i + 1)));
        }
      }
      throw new Error(`${target}: ${(last as Error).message}`);
    })());
  }
  return cache.get(target)!;
}

interface Found { module: number; lesson: string; quote: string; refs: string[] }

export function collect(): Found[] {
  const out: Found[] = [];
  for (const m of MODULES) for (const l of m.lessons) {
    const texts: string[] = [];
    for (const s of l.steps) {
      texts.push(s.text, s.goal ?? '', s.hint ?? '');
      const qs = (s.lab?.params as { questions?: { q: string; why: string; options: string[] }[] } | undefined)?.questions;
      if (qs) for (const q of qs) texts.push(q.q, q.why, ...q.options);
    }
    const seen = new Set<string>();
    // strings dentro de blocos de código são código, não citações
    for (const t of texts.map((x) => x.replace(/```[\s\S]*?```/g, ' '))) for (const mm of t.matchAll(/"([^"\n]{12,})"/g)) {
      const q = mm[1];
      if (!isSourceQuote(q) || seen.has(q)) continue;
      seen.add(q);
      out.push({ module: m.n, lesson: l.id, quote: q, refs: l.refs });
    }
  }
  return out;
}

async function main() {
  const soft = process.argv.includes('--soft');
  const found = collect();
  let missing = 0, unreachable = 0;
  for (const f of found) {
    const urls = f.refs.map((id) => RES[id]?.url).filter(Boolean) as string[];
    if (ROADMAP_TOPICS[f.quote]) urls.push(ROADMAP_RAW + ROADMAP_TOPICS[f.quote]);
    const pages = await Promise.all(urls.map((u) => load(u).then((t) => ({ u, t }), (e: Error) => ({ u, t: null as string | null, e }))));
    const ok = pages.some((p) => p.t !== null && contains(p.t, f.quote));
    if (ok) continue;
    const failed = pages.filter((p) => p.t === null);
    if (failed.length) {
      unreachable++;
      console.log(`? M${f.module} ${f.lesson}: "${f.quote}"\n    não encontrada nas páginas lidas; sem acesso a: ${failed.map((p) => ('e' in p ? (p.e as Error).message : p.u)).join(', ')}`);
    } else {
      missing++;
      console.log(`✗ M${f.module} ${f.lesson}: "${f.quote}"\n    não está em: ${urls.join(', ')}`);
    }
  }
  console.log(`\n${found.length} citações, ${found.length - missing - unreachable} conferidas, ${missing} ausentes, ${unreachable} sem acesso à fonte.`);
  if (missing || (unreachable && !soft)) process.exit(1);
}

if (process.argv[1]?.endsWith('check-quotes.ts')) void main();
