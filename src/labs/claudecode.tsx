import { useMemo, useState } from 'react';
import {
  CACHE_ACTIONS, cacheStart, cacheStats, cacheStep, checkCmd, CMD_GROUPS, CMD_TASKS, EXT_KINDS, EXT_TRIGGERS,
  type CacheAction, type CmdGroup, type ExtKind,
} from '../ai/claudecode';
import { Frame, Stat, useReport, type LabProps } from './kit';

// ---------------------------------------------------------------- terminal

export function CcTermLab({ onState }: LabProps) {
  const [solved, setSolved] = useState<string[]>([]);
  const [cur, setCur] = useState(CMD_TASKS[0].id);
  const [input, setInput] = useState('');
  const [log, setLog] = useState<{ cmd: string; ok: boolean; out: string }[]>([]);
  const [shown, setShown] = useState<string[]>([]);
  const task = CMD_TASKS.find((t) => t.id === cur)!;
  const count = (g: CmdGroup) => CMD_TASKS.filter((t) => t.group === g && solved.includes(t.id)).length;
  const total = (g: CmdGroup) => CMD_TASKS.filter((t) => t.group === g).length;
  useReport(onState, { solved, sessao: count('sessao'), contexto: count('contexto'), atalhos: count('atalhos') });

  const run = () => {
    const cmd = input.trim();
    if (!cmd) return;
    const ok = checkCmd(task, cmd);
    setLog((l) => [...l.slice(-5), { cmd, ok, out: ok ? task.out : 'Não é isso para esta tarefa. Tente de novo ou veja a resposta.' }]);
    setInput('');
    if (ok && !solved.includes(task.id)) {
      const next = [...solved, task.id];
      setSolved(next);
      const nxt = CMD_TASKS.find((t) => !next.includes(t.id) && t.group === task.group) ?? CMD_TASKS.find((t) => !next.includes(t.id));
      if (nxt) setCur(nxt.id);
    }
  };

  return (
    <Frame title="Qual comando? Terminal do Claude Code" kind="ccterm">
      <div className="cc-grid">
        <div className="cc-tasks">
          {CMD_GROUPS.map((g) => (
            <div key={g.id}>
              <div className="cc-gh">{g.l} · {count(g.id)}/{total(g.id)}</div>
              {CMD_TASKS.filter((t) => t.group === g.id).map((t) => (
                <button key={t.id} className={`cc-task${t.id === cur ? ' on' : ''}${solved.includes(t.id) ? ' ok' : ''}`} onClick={() => setCur(t.id)}>
                  <span>{solved.includes(t.id) ? '✓' : '›'}</span> {t.ask}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="cc-term">
          <p className="cc-ask"><b>Tarefa:</b> {task.ask}</p>
          <div className="cc-log" aria-live="polite">
            {log.map((l, i) => (
              <div key={i} className={l.ok ? 'ok' : 'bad'}>
                <div className="mono">&gt; {l.cmd}</div>
                <p>{l.out}</p>
              </div>
            ))}
          </div>
          <form className="cc-input" onSubmit={(e) => { e.preventDefault(); run(); }}>
            <span className="mono">&gt;</span>
            <input className="field mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="comando, /comando ou atalho (ex.: Ctrl+R)" aria-label="Comando" autoComplete="off" spellCheck={false} />
            <button className="btn primary small" type="submit">enter</button>
          </form>
          <button className="btn ghost small" onClick={() => setShown((s) => (s.includes(cur) ? s : [...s, cur]))}>
            {shown.includes(cur) ? `resposta: ${task.answer}` : 'mostrar uma resposta'}
          </button>
        </div>
      </div>
      <p className="lab-note muted">
        Atalhos de teclado vão escritos por extenso (Esc, Shift+Tab, Ctrl+R). Cada resposta vem da referência da CLI, do modo interativo ou da lista de
        comandos da documentação do Claude Code.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- cache de prompt

export function CacheLab({ onState }: LabProps) {
  const [st, setSt] = useState(cacheStart);
  const [last, setLast] = useState<CacheAction | null>(null);
  const s = cacheStats(st);
  useReport(onState, { requests: s.requests, fullRebuilds: s.fullRebuilds, fromCache: s.fromCache, used: st.used });
  const max = Math.max(...st.reqs.map((r) => r.cached + r.fresh));
  const reqs = st.reqs.slice(-12);
  const offset = st.reqs.length - reqs.length;
  const doc = last ? CACHE_ACTIONS.find((a) => a.id === last)!.doc : 'A primeira requisição sempre processa e grava tudo no cache.';

  return (
    <Frame
      title="Cache de prompt numa sessão do Claude Code"
      kind="cache"
      actions={<button className="btn ghost small" onClick={() => { setSt(cacheStart()); setLast(null); }}>nova sessão</button>}
    >
      <div className="cache-acts">
        {CACHE_ACTIONS.map((a) => (
          <button key={a.id} className={`btn small ${a.keeps ? '' : 'warn'}`} onClick={() => { setSt((x) => cacheStep(x, a.id)); setLast(a.id); }}>
            {a.l}
          </button>
        ))}
      </div>
      <div className="cache-bars" role="img" aria-label="Tokens de entrada por requisição: do cache e reprocessados">
        {reqs.map((r, i) => (
          <div key={offset + i} className="cache-row">
            <span className="mono cache-n">#{offset + i + 1} {r.action === 'inicio' ? 'início' : CACHE_ACTIONS.find((a) => a.id === r.action)!.l}</span>
            <div className="cache-bar">
              <i className="hit" style={{ width: `${(r.cached / max) * 100}%` }} />
              <i className={r.full && offset + i > 0 ? 'miss full' : 'miss'} style={{ width: `${(r.fresh / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="lab-note mono" style={{ textAlign: 'center' }}>
        <span className="ok-t">■</span> lido do cache · <span className="warn-t">■</span> processado e gravado · <span className="bad-t">■</span> reconstrução completa
      </p>
      <p className="lab-note">{doc}</p>
      <div className="stats">
        <Stat label="requisições" value={s.requests} />
        <Stat label="tokens de entrada do cache" value={`${Math.round(s.fromCache * 100)}%`} />
        <Stat label="reconstruções completas" value={s.fullRebuilds} tone={s.fullRebuilds ? 'warn' : undefined} />
      </div>
      <p className="lab-note muted">
        Comportamento de cada ação: página de cache de prompt da documentação do Claude Code. Os tamanhos (18k de system prompt, 4k de projeto, 3k por troca) e o
        tamanho do resumo do /compact são exemplos nossos.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- qual extensão

export function ExtensionsLab({ onState }: LabProps) {
  const [pick, setPick] = useState<Record<string, ExtKind | ''>>({});
  const [checked, setChecked] = useState(false);
  const correct = useMemo(() => EXT_TRIGGERS.filter((t) => pick[t.id] === t.ans).length, [pick]);
  const answered = EXT_TRIGGERS.filter((t) => pick[t.id]).length;
  useReport(onState, { correct: checked ? correct : 0, total: checked ? EXT_TRIGGERS.length : 0, answered });

  return (
    <Frame title="Qual extensão do Claude Code usar?" kind="extensions">
      <div className="ext-list">
        {EXT_TRIGGERS.map((t) => {
          const v = pick[t.id] ?? '';
          const mark = checked && v ? (v === t.ans ? 'ok' : 'bad') : '';
          return (
            <label key={t.id} className={`ext-row ${mark}`}>
              <span>{t.t}</span>
              <select className="field" value={v} onChange={(e) => { setPick({ ...pick, [t.id]: e.target.value as ExtKind }); setChecked(false); }}>
                <option value="">escolha…</option>
                {EXT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.l}</option>)}
              </select>
            </label>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn primary small" disabled={answered < EXT_TRIGGERS.length} onClick={() => setChecked(true)}>conferir</button>
        <span className="mono muted" style={{ fontSize: 12 }}>{checked ? `${correct}/${EXT_TRIGGERS.length} certas` : `${answered}/${EXT_TRIGGERS.length} respondidas`}</span>
      </div>
      <p className="lab-note muted">Gatilhos e respostas da tabela "Build your setup over time", na página Extend Claude Code da documentação.</p>
    </Frame>
  );
}
