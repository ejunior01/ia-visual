import { Fragment, Suspense, type ReactNode } from 'react';
import { FIGS, FigLoading } from '../figures';

/**
 * Markdown mínimo do curso:
 * - parágrafos (\n\n), **negrito**, `código`, *itálico*, [links](url);
 * - listas numeradas ("1. " em linhas seguidas) e com "- ";
 * - citações ("> ") e notas: "> [!fonte] título opcional", "> [!erro]", "> [!nota]", "> [!conta]";
 * - tabelas (linhas que começam com "|"; a segunda linha é o separador "|---|");
 * - blocos de código (```, com linguagem opcional);
 * - figuras interativas: um bloco ```fig com o nome da figura na primeira linha e, opcionalmente, parâmetros em JSON na segunda;
 * - seções recolhíveis: "+++ título" ... "+++", com qualquer conteúdo dentro.
 */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{inline(p.slice(2, -2))}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    if (p.length > 2 && p.startsWith('*') && p.endsWith('*')) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export const CALLOUTS: Record<string, string> = {
  fonte: 'na fonte',
  erro: 'erro comum',
  nota: 'nota',
  conta: 'conta nossa',
};

const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

function block(p: string, key: number): ReactNode {
  const lines = p.split('\n');
  const items = lines.map((l) => /^(\d+)\.\s+(.*)$/.exec(l));
  if (items.every(Boolean)) {
    return (
      <div key={key} className="ol">
        {items.map((m, i) => (
          <p key={i} className="li"><span className="li-n">{m![1]}</span><span>{inline(m![2])}</span></p>
        ))}
      </div>
    );
  }
  if (lines.every((l) => /^-\s+/.test(l))) {
    return <ul key={key} className="ul">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^-\s+/, ''))}</li>)}</ul>;
  }
  if (lines.length >= 2 && lines.every((l) => l.trim().startsWith('|')) && /^\|?[\s:|-]+\|?$/.test(lines[1].trim())) {
    const head = cells(lines[0]);
    return (
      <div key={key} className="tbl-wrap prose-tbl">
        <table className="tbl">
          <thead><tr>{head.map((h, i) => <th key={i}>{inline(h)}</th>)}</tr></thead>
          <tbody>{lines.slice(2).map((l, r) => <tr key={r}>{cells(l).map((c, i) => <td key={i}>{inline(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  if (lines.every((l) => l.startsWith('>'))) {
    const body = lines.map((l) => l.replace(/^>\s?/, ''));
    const call = /^\[!(\w+)\]\s*(.*)$/.exec(body[0]);
    if (call && CALLOUTS[call[1]]) {
      return (
        <aside key={key} className={`callout ${call[1]}`}>
          <div className="callout-h">{CALLOUTS[call[1]]}{call[2] && <span>: {inline(call[2])}</span>}</div>
          <Rich text={body.slice(1).join('\n')} />
        </aside>
      );
    }
    return <blockquote key={key}>{body.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>)}</blockquote>;
  }
  return <p key={key}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>)}</p>;
}

/** Uma figura interativa embutida no texto. */
export function Figure({ name, params }: { name: string; params?: Record<string, unknown> }) {
  const F = FIGS[name];
  if (!F) return <p className="bad-t mono">figura desconhecida: {name}</p>;
  return (
    <Suspense fallback={<FigLoading />}>
      <F params={params} />
    </Suspense>
  );
}

/** Separa o texto em pedaços de topo: código/figuras, seções recolhíveis e o resto. */
type Piece = { t: 'md'; s: string } | { t: 'code'; lang: string; s: string } | { t: 'more'; title: string; s: string };

export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  const re = /```([\w#+-]*)\n?([\s\S]*?)\n?```|^\+\+\+[ \t]+(.+)\n([\s\S]*?)\n\+\+\+[ \t]*$/gm;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: 'md', s: text.slice(last, m.index) });
    if (m[3] !== undefined) out.push({ t: 'more', title: m[3], s: m[4] });
    else out.push({ t: 'code', lang: m[1], s: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'md', s: text.slice(last) });
  return out;
}

export function Rich({ text, className }: { text: string; className?: string }) {
  let k = 0;
  return (
    <div className={className}>
      {pieces(text).map((p) => {
        if (p.t === 'code') {
          if (p.lang === 'fig') {
            const [name, ...rest] = p.s.trim().split('\n');
            const params = rest.length ? (JSON.parse(rest.join('\n')) as Record<string, unknown>) : undefined;
            return <Figure key={k++} name={name.trim()} params={params} />;
          }
          return <pre key={k++} className="code-block" data-lang={p.lang || undefined}>{p.s}</pre>;
        }
        if (p.t === 'more') {
          return (
            <details key={k++} className="more">
              <summary><span className="more-tag">mais fundo</span> {inline(p.title)}</summary>
              <Rich text={p.s} />
            </details>
          );
        }
        return p.s.trim().split(/\n\n+/).filter((x) => x.trim()).map((x) => block(x.trim(), k++));
      })}
    </div>
  );
}

export { inline };
