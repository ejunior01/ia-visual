import { useMemo, useState } from 'react';
import {
  E2E_BUGS, evaluate, FEATURES, fmtCall, H, loadMemory, MEM_FILES, MEM_TOUCH, PERM_CALLS, PERM_START, runHooks, simulateHarness,
  type HarnessCfg, type Outcome, type PermMode, type PreHook, type Rules,
} from '../ai/harness';
import { Check, Frame, Json, Seg, Stat, useReport, type LabProps } from './kit';

// ---------------------------------------------------------------- harness para tarefas longas

const H_OPTS: { k: keyof HarnessCfg; l: string; d: string }[] = [
  { k: 'featureList', l: 'feature_list.json', d: 'todas as funcionalidades, marcadas como falhando' },
  { k: 'progress', l: 'claude-progress.txt + git', d: 'notas e um commit ao fim de cada funcionalidade' },
  { k: 'init', l: 'init.sh', d: 'um script que sobe o servidor de desenvolvimento' },
  { k: 'incremental', l: 'uma funcionalidade por vez', d: 'em vez de tentar o app inteiro' },
  { k: 'e2e', l: 'teste ponta a ponta', d: 'no navegador, como um usuário, antes de marcar passes: true' },
];

export function HarnessLab({ params, onState }: LabProps) {
  const start = (params?.start as Partial<HarnessCfg>) ?? {};
  const [cfg, setCfg] = useState<HarnessCfg>({ featureList: false, progress: false, init: false, incremental: false, e2e: false, ...start });
  const run = useMemo(() => simulateHarness(cfg), [cfg]);
  const ok = run.finished && run.hidden === 0 && !run.declaredEarly;
  useReport(onState, { ...cfg, sessions: run.sessions.length, working: run.working, hidden: run.hidden, half: run.half, declaredEarly: run.declaredEarly, finished: run.finished, ok });

  const markedBy = (i: number) => {
    const s = run.sessions.findIndex((x) => x.done > i);
    return s;
  };

  return (
    <Frame title="Harness para um app de chat em várias sessões" kind="harness">
      <div className="lab-sub">o que o harness dá ao agente</div>
      <div className="grid2" style={{ gap: 6 }}>
        {H_OPTS.map((o) => (
          <Check key={o.k} checked={cfg[o.k]} onChange={(v) => setCfg({ ...cfg, [o.k]: v })} label={<span><b className="mono">{o.l}</b> <span className="muted">· {o.d}</span></span>} />
        ))}
      </div>
      <div className="stats">
        <Stat label={`sessões (máx. ${H.maxSessions})`} value={run.sessions.length} tone={run.finished || run.declaredEarly ? undefined : 'bad'} />
        <Stat label="funcionam de verdade" value={`${run.working}/${FEATURES.length}`} tone={run.working === FEATURES.length ? undefined : 'warn'} />
        <Stat label="marcadas como prontas com bug" value={run.hidden} tone={run.hidden ? 'bad' : undefined} />
        <Stat label="deixadas pela metade" value={run.half} tone={run.half ? 'warn' : undefined} />
      </div>
      {run.declaredEarly && <p className="lab-note bad-t">Declarou vitória cedo: sem uma lista do que falta, o agente vê um app rodando e conclui que acabou.</p>}
      <div className="row tight">
        {FEATURES.map((f, i) => {
          const st = run.sessions.at(-1)!.done > i;
          const bug = st && E2E_BUGS.has(i) && !cfg.e2e;
          const s = markedBy(i);
          return (
            <span key={f} className={`chip static${st && !bug ? ' on' : ''}`} title={f} style={bug ? { borderColor: 'var(--red)', color: 'var(--red)' } : undefined}>
              {bug ? '⚠' : st ? '✓' : '·'} F{i + 1}{st && s >= 0 ? <span className="muted"> s{s + 1}</span> : null}
            </span>
          );
        })}
      </div>
      <div className="trace">
        {run.sessions.map((s) => (
          <div key={s.n} className={`tr ${s.n === 1 && cfg.featureList ? 'act' : 'obs'}`}>
            <div className="tk">sessão {s.n} · {s.n === 1 ? 'agente inicializador' : 'agente de código'} · {s.done}/{FEATURES.length}</div>
            <p style={{ fontStyle: 'normal' }}>{s.lines.join(' → ') || 'começa do zero, sem nada preparado'}</p>
          </div>
        ))}
      </div>
      {cfg.featureList && (
        <>
          <div className="lab-sub">feature_list.json (formato do artigo; o agente só pode mudar "passes")</div>
          <Json value={[{ category: 'functional', description: FEATURES[0], steps: ['Abrir o app', 'Clicar em "nova conversa"', 'Ver uma conversa vazia na lateral'], passes: run.sessions.at(-1)!.done > 0 }]} />
        </>
      )}
      <p className="lab-note muted">
        Simulação simplificada: cada sessão tem {H.budget} unidades de contexto e os custos são ilustrativos. Os modos de falha e as correções vêm do artigo
        da Anthropic sobre harnesses para agentes de longa duração.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- permissões

const toLines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const OUT_L: Record<Outcome, string> = { allow: 'permite', ask: 'pergunta', deny: 'nega' };
const OUT_C: Record<Outcome, string> = { allow: 'ok-t', ask: 'warn-t', deny: 'bad-t' };

export function PermissionsLab({ onState }: LabProps) {
  const [mode, setMode] = useState<PermMode>('default');
  const [txt, setTxt] = useState({ allow: PERM_START.allow.join('\n'), ask: PERM_START.ask.join('\n'), deny: PERM_START.deny.join('\n') });
  const rules: Rules = { allow: toLines(txt.allow), ask: toLines(txt.ask), deny: toLines(txt.deny) };
  const rows = PERM_CALLS.map((c) => ({ c, v: evaluate(rules, mode, c) }));
  const correct = rows.filter((r) => r.v.outcome === r.c.want).length;
  const push = rows.find((r) => r.c.arg?.startsWith('git push'))!;
  useReport(onState, { mode, correct, total: rows.length, pushOutcome: push.v.outcome, pushList: push.v.list ?? null });

  return (
    <Frame title="Regras de permissão do Claude Code" kind="permissions">
      <div className="row">
        <span className="lab-sub" style={{ margin: 0 }}>modo</span>
        <Seg value={mode} onChange={setMode} label="Modo de permissão" options={[{ v: 'default', l: 'default' }, { v: 'acceptEdits', l: 'acceptEdits' }, { v: 'dontAsk', l: 'dontAsk' }]} />
      </div>
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
        {(['deny', 'ask', 'allow'] as const).map((k, i) => (
          <label key={k} className="box" style={{ display: 'grid', gap: 6 }}>
            <span className="lab-sub" style={{ margin: 0 }}>{i + 1}º · permissions.{k}</span>
            <textarea className="field mono" rows={5} wrap="off" spellCheck={false} value={txt[k]} onChange={(e) => setTxt({ ...txt, [k]: e.target.value })} aria-label={`Regras ${k}, uma por linha`} placeholder="uma regra por linha" />
          </label>
        ))}
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>chamada</th><th>queremos</th><th>resultado</th><th>por quê</th></tr></thead>
          <tbody>
            {rows.map(({ c, v }) => (
              <tr key={fmtCall(c)}>
                <td className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtCall(c)}</td>
                <td className={OUT_C[c.want]} title={c.note}>{OUT_L[c.want]}</td>
                <td className={OUT_C[v.outcome]}>{v.outcome === c.want ? '✓ ' : '✗ '}{OUT_L[v.outcome]}</td>
                <td className="muted" style={{ fontSize: 12 }}>{v.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="stats"><Stat label="como queremos" value={`${correct}/${rows.length}`} tone={correct === rows.length ? undefined : 'warn'} /></div>
      <div className="lab-sub">.claude/settings.json</div>
      <Json value={{ permissions: rules }} />
      <p className="lab-note muted">
        Ordem: deny, depois ask, depois allow; a primeira que casar decide, e a regra mais específica não muda a ordem. No Bash, <code>*</code> casa
        qualquer texto, inclusive espaços. Simplificado da documentação de permissões; os modos plan, auto e bypassPermissions não estão no simulador.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- hooks

const EV_CLASS = { claude: 'user', hook: 'act', tool: 'obs', block: 'block', warn: 'warnl', end: 'final' } as const;

export function HooksLab({ onState }: LabProps) {
  const [pre, setPre] = useState<PreHook>('nenhum');
  const [post, setPost] = useState(false);
  const [stop, setStop] = useState(false);
  const run = runHooks({ pre, post, stop });
  useReport(onState, { pre, post, stop, rmBlocked: run.rmBlocked, formatted: run.formatted, typeErrors: run.typeErrors });

  const hooks: Record<string, unknown> = {};
  if (pre !== 'nenhum')
    hooks.PreToolUse = [{ matcher: 'Bash', hooks: [{ type: 'command', if: 'Bash(rm *)', command: '${CLAUDE_PROJECT_DIR}/.claude/hooks/block-rm.sh' }] }];
  if (post) hooks.PostToolUse = [{ matcher: 'Edit|Write', hooks: [{ type: 'command', command: 'npx prettier --write "$(jq -r \'.tool_input.file_path\')"' }] }];
  if (stop) hooks.Stop = [{ hooks: [{ type: 'command', command: 'pnpm tsc --noEmit 1>&2 || exit 2' }] }];
  const script =
    pre === 'exit2' ? 'echo "Bloqueado: rm não é permitido" >&2\nexit 2'
      : pre === 'json' ? 'echo \'{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"rm bloqueado por hook"}}\'\nexit 0'
        : pre === 'exit1' ? 'echo "rm não é permitido" >&2\nexit 1' : '';

  return (
    <Frame title="Hooks: o que roda em volta de cada ação" kind="hooks">
      <div className="row">
        <span className="lab-sub" style={{ margin: 0 }}>PreToolUse em rm</span>
        <Seg value={pre} onChange={setPre} label="Hook PreToolUse" options={[{ v: 'nenhum', l: 'nenhum' }, { v: 'exit1', l: 'exit 1' }, { v: 'exit2', l: 'exit 2' }, { v: 'json', l: 'JSON deny' }]} />
      </div>
      <div className="row">
        <Check label={<span><b className="mono">PostToolUse</b> <span className="muted">· prettier depois de Edit|Write</span></span>} checked={post} onChange={setPost} />
        <Check label={<span><b className="mono">Stop</b> <span className="muted">· tsc antes de encerrar</span></span>} checked={stop} onChange={setStop} />
      </div>
      <div className="trace">
        {run.events.map((e, i) => (
          <div key={i} className={`tr ${EV_CLASS[e.kind]}`}>
            <div className="tk">{e.label}</div>
            <p style={{ fontStyle: 'normal' }}>{e.text}</p>
          </div>
        ))}
      </div>
      {Object.keys(hooks).length > 0 && (
        <div className="grid2">
          <div>
            <div className="lab-sub">.claude/settings.json</div>
            <Json value={{ hooks }} />
          </div>
          {script && (
            <div>
              <div className="lab-sub">.claude/hooks/block-rm.sh</div>
              <pre className="json">{`#!/bin/bash\n# recebe o JSON do evento no stdin (tool_name, tool_input…)\n${script}`}</pre>
            </div>
          )}
        </div>
      )}
      <p className="lab-note muted">Turno roteirizado. A semântica dos códigos de saída e do JSON segue a documentação de hooks do Claude Code.</p>
    </Frame>
  );
}

// ---------------------------------------------------------------- CLAUDE.md

export function ClaudeMdLab({ onState }: LabProps) {
  const [touched, setTouched] = useState<string[]>([]);
  const [local, setLocal] = useState(true);
  const [sel, setSel] = useState('/repo/CLAUDE.md');
  const loaded = loadMemory(touched, { local });
  useReport(onState, { loaded: loaded.map((l) => l.path), touched });
  const file = MEM_FILES.find((f) => f.path === sel);

  return (
    <Frame title="Quais CLAUDE.md entram no contexto" kind="claudemd">
      <div className="lab-sub">pasta de trabalho: /repo · arquivos que o Claude abre durante a sessão</div>
      <div className="row tight">
        {MEM_TOUCH.map((t) => (
          <button key={t} type="button" className={`chip${touched.includes(t) ? ' on' : ''}`} aria-pressed={touched.includes(t)} onClick={() => setTouched(touched.includes(t) ? touched.filter((x) => x !== t) : [...touched, t])}>
            {t.replace('/repo/', '')}
          </button>
        ))}
      </div>
      <Check label={<span><b className="mono">CLAUDE.local.md</b> <span className="muted">· existe nesta máquina</span></span>} checked={local} onChange={setLocal} />
      <div className="grid2">
        <ol className="trace" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {loaded.map((l, i) => (
            <li key={l.path} className={`tr ${l.when === 'início' ? 'obs' : 'act'}`} onClick={() => setSel(l.path)} style={{ cursor: 'pointer', outline: sel === l.path ? '1px solid var(--green)' : undefined }}>
              <div className="tk">{i + 1} · {l.when}</div>
              <p className="mono" style={{ fontStyle: 'normal', fontSize: 13 }}>{l.path}</p>
              <p className="muted" style={{ fontSize: 12 }}>{l.why}</p>
            </li>
          ))}
        </ol>
        <div className="box">
          <div className="lab-sub">{file?.scope}</div>
          <p className="mono" style={{ fontSize: 12, margin: '0 0 6px' }}>{sel}</p>
          {file?.paths && <pre className="json">{`---\npaths:\n  - "${file.paths}"\n---`}</pre>}
          <pre className="json" style={{ whiteSpace: 'pre-wrap' }}>{file?.text}</pre>
          <p className="lab-note muted" style={{ marginTop: 8 }}>
            Ainda fora: {MEM_FILES.filter((f) => !loaded.some((l) => l.path === f.path)).map((f) => f.path.replace('/repo/', '')).join(', ') || 'nada'}
          </p>
        </div>
      </div>
      <p className="lab-note muted">Os arquivos são somados, não se sobrescrevem. Imports com @ vão até quatro saltos. Ordem e regras da documentação de memória do Claude Code.</p>
    </Frame>
  );
}
