import { Fragment, type ReactNode } from 'react';

/**
 * Markdown mínimo: parágrafos (\n\n), **negrito**, `código`, *itálico*, [links](url),
 * listas numeradas ("1. " em linhas seguidas), listas com "- ", citações ("> ") e blocos de código (```, com linguagem opcional).
 */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    if (p.length > 2 && p.startsWith('*') && p.endsWith('*')) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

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
  if (lines.every((l) => l.startsWith('>'))) {
    return <blockquote key={key}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l.replace(/^>\s?/, ''))}</Fragment>)}</blockquote>;
  }
  return <p key={key}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>)}</p>;
}

export function Rich({ text, className }: { text: string; className?: string }) {
  // separa blocos de código antes de quebrar em parágrafos
  const chunks = text.split(/```([\w#+-]*)\n?([\s\S]*?)\n?```/g);
  let k = 0;
  return (
    <div className={className}>
      {chunks.map((c, i) =>
        i % 3 === 1 ? null : i % 3 === 2 ? (
          <pre key={k++} className="code-block" data-lang={chunks[i - 1] || undefined}>{c}</pre>
        ) : (
          c.trim().split(/\n\n+/).filter((p) => p.trim()).map((p) => block(p.trim(), k++))
        ),
      )}
    </div>
  );
}

export { inline };
