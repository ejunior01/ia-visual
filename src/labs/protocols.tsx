import { useState } from 'react';
import { emptyServer, handle, META, request, type Exchange, type McpServerState, type McpVersion, type Msg } from '../ai/mcp';
import { CATALOG, matchSkills, META_TOKENS, resourcesFor, SKILL_TEMPLATE, validateSkill, parseSkill } from '../ai/skills';
import { approxTokens, fmt } from '../ai/text';
import { play } from '../sound';
import { Check, Frame, Json, Seg, Stat, useReport, type LabProps } from './kit';

// ---------- inspetor MCP ----------

interface Preset { id: string; l: string; v?: McpVersion; make: (id: number, v: McpVersion) => Msg }

const PRESETS: Preset[] = [
  { id: 'discover', l: 'server/discover', v: '2026-07-28', make: (id, v) => request(id, 'server/discover', {}, v) },
  { id: 'initialize', l: 'initialize', v: '2025-11-25', make: (id, v) => request(id, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'ia-visual-inspetor', version: '1.0.0' } }, v) },
  { id: 'initialized', l: 'notifications/initialized', v: '2025-11-25', make: () => ({ jsonrpc: '2.0', method: 'notifications/initialized' }) },
  { id: 'tools/list', l: 'tools/list', make: (id, v) => request(id, 'tools/list', {}, v) },
  { id: 'buscar', l: 'tools/call buscar_notas', make: (id, v) => request(id, 'tools/call', { name: 'buscar_notas', arguments: { termo: 'RAG' } }, v) },
  { id: 'criar', l: 'tools/call criar_tarefa (sem prazo)', make: (id, v) => request(id, 'tools/call', { name: 'criar_tarefa', arguments: { titulo: 'Escrever evals de regressão' } }, v) },
  { id: 'resources/list', l: 'resources/list', make: (id, v) => request(id, 'resources/list', {}, v) },
  { id: 'read', l: 'resources/read', make: (id, v) => request(id, 'resources/read', { uri: 'notas://reunioes/2026-12-02' }, v) },
  { id: 'prompts/get', l: 'prompts/get', make: (id, v) => request(id, 'prompts/get', { name: 'resumir_reuniao', arguments: { data: '2026-11-30' } }, v) },
  { id: 'nometa', l: 'tools/list sem _meta', v: '2026-07-28', make: (id, v) => request(id, 'tools/list', {}, v, false) },
  { id: 'badver', l: 'versão 1900-01-01', v: '2026-07-28', make: (id, v) => { const m = request(id, 'tools/list', {}, v); m.params._meta[META.version] = '1900-01-01'; return m; } },
];

export function McpLab({ onState }: LabProps) {
  const [version, setVersion] = useState<McpVersion>('2026-07-28');
  const [server, setServer] = useState<McpServerState>(emptyServer());
  const [log, setLog] = useState<Exchange[]>([]);
  const [nextId, setNextId] = useState(1);
  const [draft, setDraft] = useState(() => JSON.stringify(request(1, 'server/discover', {}, '2026-07-28'), null, 2));
  const [pendingInput, setPendingInput] = useState<{ req: Msg; key: string; message: string; state: string } | null>(null);
  const [answer, setAnswer] = useState('2026-12-15');
  const [methods, setMethods] = useState<string[]>([]);
  const [errors, setErrors] = useState<number[]>([]);
  const [flow, setFlow] = useState({ inputRequired: false, retried: false, legacyElicit: false });
  useReport(onState, { version, methods, errors, ...flow, tasks: server.tasks.length, initialized: server.initialized });

  const send = (msg: Msg) => {
    const { state, out } = handle(server, msg, version);
    setServer(state);
    setLog((l) => [...l, { dir: 'c2s' as const, msg }, ...out].slice(-14));
    if (msg.method) setMethods((m) => (m.includes(msg.method!) ? m : [...m, msg.method!]));
    const nid = typeof msg.id === 'number' ? Math.max(nextId, msg.id + 1) : nextId;
    setNextId(nid);
    const res = out.find((x) => x.dir === 's2c' && x.msg.id === msg.id)?.msg;
    if (out.some((x) => x.msg.method === 'elicitation/create')) setFlow((f) => ({ ...f, legacyElicit: true }));
    if (res?.error) {
      setErrors((e) => (e.includes(res.error!.code) ? e : [...e, res.error!.code]));
      play('error');
    } else if (res?.result?.resultType === 'input_required') {
      const [key, ir] = Object.entries<any>(res.result.inputRequests)[0];
      setPendingInput({ req: msg, key, message: ir.params.message, state: res.result.requestState });
      setFlow((f) => ({ ...f, inputRequired: true }));
      play('open');
    } else {
      if (msg.params?.inputResponses) setFlow((f) => ({ ...f, retried: true }));
      play(res?.result?.structuredContent ? 'commit' : 'send');
    }
  };

  const sendDraft = () => {
    try {
      send(JSON.parse(draft));
    } catch (e) {
      setLog((l) => [...l, { dir: 's2c' as const, msg: { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' } } as Msg, note: `JSON inválido: ${(e as Error).message}` }]);
      setErrors((x) => (x.includes(-32700) ? x : [...x, -32700]));
      play('error');
    }
  };

  const answerInput = (accept: boolean) => {
    if (!pendingInput) return;
    const p = pendingInput.req.params;
    const retry = request(nextId, 'tools/call', {
      name: p.name,
      arguments: p.arguments,
      inputResponses: { [pendingInput.key]: accept ? { action: 'accept', content: { [pendingInput.key]: answer } } : { action: 'decline' } },
      requestState: pendingInput.state,
    }, version);
    setPendingInput(null);
    setDraft(JSON.stringify(retry, null, 2));
    send(retry);
  };

  const pick = (p: Preset) => {
    const v = p.v ?? version;
    if (v !== version) switchVersion(v);
    setDraft(JSON.stringify(p.make(nextId, v), null, 2));
    play('tab');
  };
  const switchVersion = (v: McpVersion) => {
    setVersion(v);
    setServer(emptyServer());
    setLog([]);
    setPendingInput(null);
  };

  return (
    <Frame title="Inspetor MCP (servidor simulado: notas-mcp)" kind="mcp">
      <div className="row">
        <span className="mono muted" style={{ fontSize: 12 }}>protocolo</span>
        <Seg value={version} options={[{ v: '2026-07-28', l: '2026-07-28 (sem estado)' }, { v: '2025-11-25', l: '2025-11-25 (legado)' }]} onChange={(v) => { switchVersion(v); setDraft(JSON.stringify(v === '2026-07-28' ? request(nextId, 'server/discover', {}, v) : PRESETS[1].make(nextId, v), null, 2)); }} label="Versão" />
        {version === '2025-11-25' && <span className={`chip static${server.initialized ? ' on' : ''}`}>sessão {server.initialized ? 'aberta' : 'fechada'}</span>}
      </div>
      <div className="row tight">
        {PRESETS.filter((p) => !p.v || p.v === version).map((p) => <button key={p.id} className="chip" onClick={() => pick(p)}>{p.l}</button>)}
      </div>
      <div className="grid2">
        <div>
          <div className="lab-sub">requisição (cliente → servidor), edite à vontade</div>
          <textarea className="field" rows={12} wrap="off" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} aria-label="Requisição JSON-RPC" />
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn primary" onClick={sendDraft}>enviar</button>
            <button className="btn ghost small" onClick={() => { setLog([]); setServer(emptyServer()); }}>limpar</button>
          </div>
          {pendingInput && (
            <div className="approve" style={{ marginTop: 10 }}>
              <b>o servidor precisa de entrada</b>
              <span>{pendingInput.message}</span>
              <input className="field" value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Resposta" />
              <div className="row">
                <button className="btn primary small" onClick={() => answerInput(true)}>responder e repetir a chamada</button>
                <button className="btn danger small" onClick={() => answerInput(false)}>recusar</button>
              </div>
            </div>
          )}
          {server.tasks.length > 0 && <p className="lab-note" style={{ marginTop: 8 }}>Tarefas criadas no servidor: {server.tasks.map((t) => `${t.titulo} (${t.prazo})`).join('; ')}</p>}
        </div>
        <div>
          <div className="lab-sub">mensagens</div>
          <div className="trace" style={{ maxHeight: 460, overflowY: 'auto' }} aria-live="polite">
            {!log.length && <p className="lab-note muted">Escolha uma mensagem acima e envie.</p>}
            {log.map((x, i) => (
              <div key={i}>
                <div className="mono muted" style={{ fontSize: 11 }}>{x.dir === 'c2s' ? '→ cliente para servidor' : '← servidor para cliente'}</div>
                <Json value={x.msg} className={x.msg.error ? 'err' : x.dir} />
                {x.note && <p className="lab-note" style={{ marginTop: 4 }}>{x.note}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}

// ---------- divulgação progressiva ----------

const QUERIES = [
  'preciso renomear uma coluna na migration do EF Core sem perder dados',
  'escreve o postmortem da queda de ontem',
  'qual a capital da Austrália?',
  'audita as fórmulas da DRE dessa planilha',
];

export function SkillsLab({ onState }: LabProps) {
  const [q, setQ] = useState(QUERIES[2]);
  const [all, setAll] = useState(false);
  const matches = matchSkills(q);
  const active = matches[0].score >= 2 ? matches[0].skill : null;
  const res = active ? resourcesFor(active, q) : [];
  const lvl1 = CATALOG.reduce((s, x) => s + META_TOKENS(x), 0);
  const lvl2 = all ? CATALOG.reduce((s, x) => s + x.body, 0) : active?.body ?? 0;
  const lvl3 = all ? CATALOG.reduce((s, x) => s + x.resources.reduce((a, r) => a + r.tokens, 0), 0) : res.reduce((a, r) => a + r.tokens, 0);
  const total = lvl1 + lvl2 + lvl3;
  useReport(onState, { active: active?.name ?? '', resources: res.map((r) => r.path), tokens: total, all });

  return (
    <Frame title="Agent Skills: carregar só o necessário" kind="skills">
      <div className="row tight">{QUERIES.map((x) => <button key={x} className={`chip${x === q ? ' on' : ''}`} onClick={() => { setQ(x); play('tab'); }}>{x}</button>)}</div>
      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pedido do usuário" />
      <Check label="sem divulgação progressiva (carregar tudo no início)" checked={all} onChange={setAll} />
      <div className="stack" aria-label="Tokens usados pelas skills">
        <i style={{ width: `${(lvl1 / 20000) * 100}%`, background: '#3dff7a' }} />
        <i style={{ width: `${(lvl2 / 20000) * 100}%`, background: '#ffd166' }} />
        <i style={{ width: `${(lvl3 / 20000) * 100}%`, background: '#be8cff' }} />
      </div>
      <div className="legend">
        <span><i style={{ background: '#3dff7a' }} />1. metadados de todas ({fmt(lvl1)})</span>
        <span><i style={{ background: '#ffd166' }} />2. SKILL.md ativado ({fmt(lvl2)})</span>
        <span><i style={{ background: '#be8cff' }} />3. arquivos lidos ({fmt(lvl3)})</span>
      </div>
      <div className="stats">
        <Stat label="tokens de skills no contexto" value={fmt(total)} tone={all ? 'warn' : undefined} />
        <Stat label="skill ativada" value={active?.name ?? 'nenhuma'} />
      </div>
      <div className="trace">
        {CATALOG.map((s) => {
          const m = matches.find((x) => x.skill === s)!;
          const on = s === active;
          return (
            <div key={s.name} className={`tr ${on ? 'final' : 'think'}`}>
              <div className="tk">{s.name} {on ? '· ativada' : ''} {m.hits.length ? `· casou: ${m.hits.join(', ')}` : ''}</div>
              <p style={{ fontStyle: 'normal' }}>{s.description}</p>
              {on && <pre>{`SKILL.md (${fmt(s.body)} tokens)\n${s.resources.map((r) => `${res.includes(r) ? '▸ lido' : '  não lido'}  ${r.path}${r.tokens ? ` (${fmt(r.tokens)})` : ' (script: executa, não lê)'}`).join('\n')}`}</pre>}
            </div>
          );
        })}
      </div>
      <p className="lab-note muted">O agente só vê nome e descrição de cada skill até decidir que uma serve. Aqui a decisão é por palavras em comum; um modelo faz isso lendo a descrição.</p>
    </Frame>
  );
}

// ---------- editor de SKILL.md ----------

const BROKEN = SKILL_TEMPLATE.replace('name: revisao-de-pr', 'name: Revisão_de_PR').replace(/description: .*\n/, 'description: Revisa PRs.\nautor: equipe\n');

export function SkillMdLab({ onState }: LabProps) {
  const [dir, setDir] = useState('revisao-de-pr');
  const [text, setText] = useState(BROKEN);
  const [edited, setEdited] = useState(false);
  const [usedExample, setUsedExample] = useState(false);
  const issues = validateSkill(dir, text);
  const errs = issues.filter((i) => i.level === 'erro');
  const warns = issues.filter((i) => i.level === 'aviso');
  const { meta, body } = parseSkill(text);
  useReport(onState, { errors: errs.length, warnings: warns.length, edited, usedExample });

  return (
    <Frame title="Escreva um SKILL.md válido" kind="skillmd">
      <div className="row">
        <span className="mono muted" style={{ fontSize: 12 }}>pasta</span>
        <input className="field" style={{ width: 220 }} value={dir} onChange={(e) => { setDir(e.target.value); setEdited(true); }} aria-label="Nome da pasta" />
        <span className="mono muted" style={{ fontSize: 12 }}>/SKILL.md · scripts/ · references/ · assets/</span>
      </div>
      <textarea className="field" rows={16} wrap="off" value={text} onChange={(e) => { setText(e.target.value); setEdited(true); }} spellCheck={false} aria-label="Conteúdo do SKILL.md" />
      <div className="stats">
        <Stat label="erros" value={errs.length} tone={errs.length ? 'bad' : undefined} />
        <Stat label="avisos" value={warns.length} tone={warns.length ? 'warn' : undefined} />
        <Stat label="metadados (~tokens)" value={approxTokens(String(meta.name ?? '') + String(meta.description ?? ''))} />
        <Stat label="corpo (~tokens)" value={fmt(approxTokens(body))} />
      </div>
      <div className="trace">
        {issues.length ? issues.map((i, k) => <div key={k} className={`tr ${i.level === 'erro' ? 'block' : 'warnl'}`}><p style={{ fontStyle: 'normal' }}><code>{i.field}</code> {i.message}</p></div>) : <div className="tr final"><p>Válido pela especificação. Pronto para validar com o skills-ref.</p></div>}
      </div>
      <div className="row">
        <button className="btn ghost small" onClick={() => { setText(BROKEN); setUsedExample(false); }}>voltar ao exemplo com erros</button>
        <button className="btn ghost small" onClick={() => { setText(SKILL_TEMPLATE); setDir('revisao-de-pr'); setUsedExample(true); }}>ver um exemplo correto</button>
      </div>
    </Frame>
  );
}
