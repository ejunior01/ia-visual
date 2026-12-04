import { Suspense, useMemo, useState } from 'react';
import { challengesOf, LESSONS, MODULES, TOTAL_CHALLENGES } from '../course/course';
import { GLOSSARY } from '../course/glossary';
import { RESOURCES } from '../course/resources';
import { ROADMAPS } from '../course/roadmap';
import type { LabKind } from '../course/types';
import { LabLoading, LABS } from '../labs';
import { href } from '../router';
import { KEYS, read } from '../storage';
import { stripAccents } from '../ai/text';
import { useProgress } from '../useProgress';
import { useSampler } from '../labs/kit';
import { Decode } from './Decode';

const norm = (s: string) => stripAccents(s.toLowerCase());

// ---------- início ----------

export function Home() {
  const { progress } = useProgress();
  const sampler = useSampler();
  const last = read<{ id: string; step: number } | null>(KEYS.last, null);
  const lastLesson = last ? LESSONS.find((l) => l.id === last.id) : null;
  const labsCount = Object.values(LABS).filter((l) => l.sandbox !== false).length;

  return (
    <div className="home">
      <section className="hero">
        <div className="kicker boot">// curso interativo · em português</div>
        <h1 className="boot boot-2"><Decode text="IA" /><span className="slash">//</span><Decode text="VISUAL" ms={900} /></h1>
        <p className="boot boot-3">
          De tokens a agentes. Como os LLMs funcionam por dentro, como escrever prompts que funcionam, e como construir com
          ferramentas, RAG, MCP e Agent Skills, com laboratórios que rodam no seu navegador.
        </p>
        <div className="actions boot boot-3">
          {lastLesson ? (
            <>
              <a className="btn primary" href={href({ page: 'lesson', id: lastLesson.id, step: last!.step })}>continuar: {lastLesson.title} →</a>
              <a className="btn" href={href({ page: 'lesson', id: LESSONS[0].id, step: 0 })}>do começo</a>
            </>
          ) : (
            <a className="btn primary" href={href({ page: 'lesson', id: LESSONS[0].id, step: 0 })}>começar →</a>
          )}
          <a className="btn" href="#/lab">laboratório livre</a>
        </div>
        <div className="stats">
          <div><b>{MODULES.length}</b>módulos</div>
          <div><b>{LESSONS.length}</b>aulas</div>
          <div><b>{labsCount}</b>laboratórios</div>
          <div><b>{progress.solved.length}/{TOTAL_CHALLENGES}</b>desafios</div>
        </div>
        <p className="mono" style={{ fontSize: 12, color: sampler ? 'var(--green)' : 'var(--dim)', marginTop: 18 }}>
          {sampler ? '● Claude ao vivo disponível: os laboratórios de prompt e de agente podem chamar o modelo de verdade.' : '○ modo simulado: tudo funciona offline. Aberto num visualizador do Claude, alguns laboratórios chamam o modelo ao vivo.'}
        </p>
      </section>

      <div className="section-title">módulos</div>
      <div className="mods">
        {MODULES.map((m, i) => {
          const done = m.lessons.filter((l) => progress.done.includes(l.id)).length;
          return (
            <a key={m.id} className="panel mod-card boot" style={{ animationDelay: `${i * 0.04}s` }} href={href({ page: 'lesson', id: m.lessons[0].id, step: 0 })}>
              <span className="mn">M{String(m.n).padStart(2, '0')}</span>
              <h3>{m.title}</h3>
              <p>{m.tagline}</p>
              <div className="meter-row"><span>{m.lessons.length} aulas</span><span>{done}/{m.lessons.length}</span></div>
              <div className="meter"><i style={{ width: `${(done / m.lessons.length) * 100}%` }} /></div>
            </a>
          );
        })}
      </div>

      <div className="section-title">como funciona</div>
      <div className="how">
        <div className="panel"><h3>passo a passo</h3><p>Cada aula é uma sequência curta de passos. O texto fica de um lado; o laboratório, do outro.</p></div>
        <div className="panel"><h3>desafios</h3><p>Os passos com ◆ pedem algo no laboratório. O curso percebe quando você conseguiu.</p></div>
        <div className="panel"><h3>tudo no navegador</h3><p>Tokenizador, atenção, busca híbrida, agente, servidor MCP: código de verdade rodando aqui. O progresso fica salvo neste navegador.</p></div>
      </div>
    </div>
  );
}

// ---------- laboratório livre ----------

export function LabsPage({ kind }: { kind?: string }) {
  const meta = kind ? LABS[kind as LabKind] : null;
  if (meta) {
    const Comp = meta.comp;
    const lessons = LESSONS.filter((l) => l.lab?.kind === kind || l.steps.some((s) => s.lab && s.lab.kind === kind));
    return (
      <div className="page" style={{ maxWidth: 1100 }}>
        <div className="crumbs"><a href="#/lab">laboratório</a> / {kind}</div>
        <Decode as="h1" text={meta.title} />
        <p className="lede">{meta.about}</p>
        <Suspense fallback={<LabLoading />}>
          <Comp key={kind} onState={() => {}} />
        </Suspense>
        {lessons.length > 0 && (
          <p className="lede" style={{ marginTop: 16 }}>
            Usado em: {lessons.map((l, i) => <span key={l.id}>{i > 0 && ' · '}<a href={href({ page: 'lesson', id: l.id, step: 0 })}>{l.title}</a></span>)}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="page" style={{ maxWidth: 1100 }}>
      <Decode as="h1" text="Laboratório" />
      <p className="lede">Todos os laboratórios do curso, para explorar livremente.</p>
      <div className="lab-index">
        {(Object.entries(LABS) as [LabKind, (typeof LABS)[LabKind]][])
          .filter(([, m]) => m.sandbox !== false)
          .map(([k, m], i) => (
            <a key={k} className="panel lab-card boot" style={{ animationDelay: `${i * 0.02}s` }} href={href({ page: 'labs', kind: k })}>
              <span className="k">lab/{k}</span>
              <b>{m.title}</b>
              <span>{m.about}</span>
            </a>
          ))}
      </div>
    </div>
  );
}

// ---------- glossário ----------

export function Glossary() {
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const nq = norm(q.trim());
    return [...GLOSSARY]
      .sort((a, b) => a.term.localeCompare(b.term, 'pt'))
      .filter((t) => !nq || norm(`${t.term} ${t.aka ?? ''} ${t.def}`).includes(nq));
  }, [q]);
  let letter = '';
  return (
    <div className="page">
      <Decode as="h1" text="Glossário" />
      <p className="lede">{GLOSSARY.length} termos, cada um ligado à aula onde aparece.</p>
      <input className="search" placeholder="filtrar: token, RAG, LoRA…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrar glossário" />
      <div className="gloss">
        {items.map((t) => {
          const L = norm(t.term[0]).toUpperCase();
          const head = L !== letter ? (letter = L) : null;
          const lesson = t.lesson ? LESSONS.find((l) => l.id === t.lesson) : null;
          return (
            <div key={t.term}>
              {head && !q && <div className="letter">{head}</div>}
              <div className="panel gloss-item" id={`g-${norm(t.term).replace(/[^a-z0-9]+/g, '-')}`}>
                <h3>{t.term}{t.aka && <small>{t.aka}</small>}</h3>
                <p>{t.def}</p>
                {lesson && <div className="see"><a href={href({ page: 'lesson', id: lesson.id, step: 0 })}>→ aula: {lesson.title}</a></div>}
              </div>
            </div>
          );
        })}
        {!items.length && <p className="muted">Nada encontrado.</p>}
      </div>
    </div>
  );
}

// ---------- roteiro (roadmaps do roadmap.sh) ----------

export function Roadmap() {
  const { progress } = useProgress();
  const [rid, setRid] = useState(ROADMAPS[0].id);
  const rm = ROADMAPS.find((r) => r.id === rid)!;
  const byId = useMemo(() => Object.fromEntries(LESSONS.map((l) => [l.id, l])), []);
  const all = rm.sections.flatMap((s) => s.items);
  const full = all.filter((i) => i.lessons.length && !i.partial).length;
  const part = all.filter((i) => i.lessons.length && i.partial).length;
  const linked = [...new Set(all.flatMap((i) => i.lessons))];
  const doneLinked = linked.filter((id) => progress.done.includes(id)).length;
  return (
    <div className="page" style={{ maxWidth: 1000 }}>
      <Decode as="h1" text="Roteiro" />
      <p className="lede">
        Roadmaps do roadmap.sh, item por item, na ordem dos PDFs, com as aulas deste curso que cobrem cada um. Os nomes dos tópicos estão como no original, em
        inglês. No fim dos roteiros AI Engineer e Claude Code, os tópicos que a versão online acrescenta ao PDF.
      </p>
      <div className="seg rm-tabs" role="tablist" aria-label="Roteiro">
        {ROADMAPS.map((r) => (
          <button key={r.id} role="tab" aria-selected={r.id === rid} className={r.id === rid ? 'on' : ''} onClick={() => setRid(r.id)}>{r.t}</button>
        ))}
      </div>
      <p className="rm-src mono">
        <a href={rm.url} target="_blank" rel="noreferrer">roadmap.sh/{rm.id} ↗</a> · <a href={rm.pdf} target="_blank" rel="noreferrer">PDF ↗</a>
      </p>
      <div className="rm-stats">
        <div><b>{full}</b>cobertos</div>
        <div><b>{part}</b>citados</div>
        <div><b>{all.length - full - part}</b>fora do curso</div>
        <div><b>{doneLinked}/{linked.length}</b>aulas do roteiro concluídas</div>
      </div>
      <p className="muted rm-legend"><span className="rm-dot full">●</span> coberto · <span className="rm-dot part">◐</span> citado, sem aprofundar · <span className="rm-dot out">○</span> fora do curso: leia no roadmap</p>
      {rm.sections.map((sec) => {
        const ok = sec.items.filter((i) => i.lessons.length).length;
        return (
          <section key={sec.id} className={`rm-sec${sec.online ? ' online' : ''}`}>
            <h2>{sec.t} <span className="rm-count">{ok}/{sec.items.length}</span></h2>
            <ul className="rm-list">
              {sec.items.map((it) => {
                const st = !it.lessons.length ? 'out' : it.partial ? 'part' : 'full';
                return (
                  <li key={it.t} className={`rm-item ${st}`}>
                    <span className={`rm-dot ${st}`} aria-label={st === 'full' ? 'coberto' : st === 'part' ? 'citado' : 'fora do curso'}>{st === 'full' ? '●' : st === 'part' ? '◐' : '○'}</span>
                    <div>
                      <span className="rm-t">{it.t}</span>
                      <div className="rm-links">
                        {it.lessons.map((id) => {
                          const l = byId[id];
                          const done = progress.done.includes(id);
                          return (
                            <a key={id} href={href({ page: 'lesson', id, step: 0 })} className={done ? 'done' : ''}>
                              {done ? '✓ ' : ''}M{String(l.module.n).padStart(2, '0')} · {l.title}
                            </a>
                          );
                        })}
                        {!it.lessons.length && <a href={rm.url} target="_blank" rel="noreferrer" className="ext">ver no roadmap.sh ↗</a>}
                      </div>
                      {it.note && <p className="rm-note">{it.note}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ---------- recursos ----------

const GROUPS = [
  { id: 'base', t: 'Fontes-base do curso' },
  { id: 'roadmap', t: 'Roadmap AI Engineer e fontes dos tópicos' },
  { id: 'harness', t: 'Harness e Claude Code' },
  { id: 'dotnet', t: 'Trilha .NET' },
  { id: 'aprofundar', t: 'Para aprofundar' },
  { id: 'papers', t: 'Papers' },
] as const;

export function Resources() {
  return (
    <div className="page" style={{ maxWidth: 1100 }}>
      <Decode as="h1" text="Recursos" />
      <p className="lede">As fontes que estruturaram o curso e o que ler depois. Os textos das aulas são originais; os links levam ao material dos autores.</p>
      {GROUPS.map((g) => (
        <section key={g.id} className="res-group">
          <h2>{g.t}</h2>
          <div className="res">
            {RESOURCES.filter((r) => r.group === g.id).map((r) => {
              const used = LESSONS.filter((l) => l.refs.includes(r.id));
              return (
                <a key={r.id} className="panel res-item" href={r.url} target="_blank" rel="noreferrer">
                  <span className="rk">{r.kind}</span>
                  <b>{r.title}</b>
                  <span>{r.about}</span>
                  {used.length > 0 && <span className="used">citado em {used.length} {used.length === 1 ? 'aula' : 'aulas'}</span>}
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------- busca (Ctrl+K) ----------

export function Palette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const results = useMemo(() => {
    const nq = norm(q.trim());
    if (!nq) return LESSONS.slice(0, 8).map((l) => ({ title: l.title, sub: `M${l.module.n} · ${l.module.title}`, to: href({ page: 'lesson', id: l.id, step: 0 }) }));
    const out: { title: string; sub: string; to: string }[] = [];
    for (const l of LESSONS) {
      if (norm(`${l.title} ${l.summary}`).includes(nq)) out.push({ title: l.title, sub: `aula · ${l.module.title}`, to: href({ page: 'lesson', id: l.id, step: 0 }) });
      l.steps.forEach((s, i) => {
        if (norm(s.title).includes(nq) || (nq.length > 3 && norm(s.text).includes(nq))) out.push({ title: s.title, sub: `passo ${i + 1} · ${l.title}`, to: href({ page: 'lesson', id: l.id, step: i }) });
      });
    }
    for (const t of GLOSSARY) if (norm(`${t.term} ${t.aka ?? ''}`).includes(nq)) out.push({ title: t.term, sub: `glossário · ${t.def.slice(0, 70)}…`, to: '#/glossario' });
    for (const rm of ROADMAPS) for (const sec of rm.sections) for (const it of sec.items) if (norm(it.t).includes(nq)) out.push({ title: it.t, sub: `roteiro ${rm.t} · ${sec.t}`, to: '#/roteiro' });
    for (const [k, m] of Object.entries(LABS)) if (m.sandbox !== false && norm(`${m.title} ${m.about}`).includes(nq)) out.push({ title: m.title, sub: 'laboratório', to: href({ page: 'labs', kind: k }) });
    return out.slice(0, 12);
  }, [q]);

  const go = (to: string) => {
    window.location.hash = to;
    onClose();
  };

  return (
    <div className="palette-bg" onClick={onClose} role="dialog" aria-modal="true" aria-label="Buscar">
      <div className="panel palette" onClick={(e) => e.stopPropagation()}>
        <input
          className="search"
          autoFocus
          placeholder="buscar aulas, passos, termos, laboratórios…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            else if (e.key === 'Enter' && results[sel]) go(results[sel].to);
          }}
          aria-label="Buscar"
        />
        <ul>
          {results.map((r, i) => (
            <li key={`${r.to}-${r.title}-${i}`}>
              <a href={r.to} className={i === sel ? 'sel' : ''} onClick={(e) => { e.preventDefault(); go(r.to); }} onMouseEnter={() => setSel(i)}>
                {r.title}
                <small>{r.sub}</small>
              </a>
            </li>
          ))}
          {!results.length && <li className="muted" style={{ padding: 10 }}>Nada encontrado.</li>}
        </ul>
      </div>
    </div>
  );
}

export function useLessonProgress() {
  const { progress } = useProgress();
  return (id: string) => {
    const l = LESSONS.find((x) => x.id === id)!;
    const ch = challengesOf(l);
    return { done: progress.done.includes(id), solved: ch.filter((k) => progress.solved.includes(k)).length, total: ch.length };
  };
}
