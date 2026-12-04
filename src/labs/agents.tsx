import { useEffect, useRef, useState } from 'react';
import { AGENT_SYSTEM, runTool, TASKS, TOOLS } from '../ai/agent';
import { explainError } from '../ai/claude';
import { FACTS, simulateContext, type CtxStrategy } from '../ai/sims';
import { fmt } from '../ai/text';
import { play } from '../sound';
import { burst } from '../components/Rain';
import { Check, Frame, Json, Seg, Slider, Stat, useReport, useSampler, type LabProps } from './kit';

// ---------- agente ReAct ----------

interface Ev { kind: 'user' | 'think' | 'act' | 'obs' | 'final' | 'block'; text: string; json?: unknown }

export function AgentLab({ onState, params }: LabProps) {
  const sampler = useSampler();
  const [taskId, setTaskId] = useState(String(params?.task ?? TASKS[0].id));
  const task = TASKS.find((t) => t.id === taskId)!;
  const [evs, setEvs] = useState<Ev[]>([{ kind: 'user', text: task.prompt }]);
  const [ti, setTi] = useState(0);
  const [phase, setPhase] = useState<'think' | 'act' | 'final' | 'done'>('think');
  const [pending, setPending] = useState(false);
  const [finished, setFinished] = useState<string[]>([]);
  const [approvals, setApprovals] = useState(0);
  const [denials, setDenials] = useState(0);
  const [live, setLive] = useState(false);
  const [liveText, setLiveText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [liveOk, setLiveOk] = useState(true);
  const approver = useRef<((ok: boolean) => void) | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useReport(onState, { task: taskId, finished, approvals, denials, live });
  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [evs.length, pending]);

  const reset = (id = taskId) => {
    ctrl.current?.abort();
    const t = TASKS.find((x) => x.id === id)!;
    setEvs([{ kind: 'user', text: t.prompt }]);
    setTi(0);
    setPhase('think');
    setPending(false);
    setLiveText('');
    setErr('');
    setBusy(false);
  };
  const finish = (id: string) => setFinished((f) => (f.includes(id) ? f : [...f, id]));

  const step = (decision?: boolean) => {
    if (phase === 'done') return;
    const t = task.turns[ti];
    if (phase === 'think') {
      setEvs((e) => [...e, { kind: 'think', text: t.thought }]);
      setPhase(t.action ? 'act' : 'final');
      play('tab');
      return;
    }
    if (phase === 'act' && t.action) {
      const def = TOOLS.find((x) => x.name === t.action!.tool)!;
      if (def.needsApproval && decision === undefined) {
        setPending(true);
        play('open');
        return;
      }
      setPending(false);
      const act: Ev = { kind: 'act', text: t.action.tool, json: t.action.input };
      if (decision === false) {
        setDenials((d) => d + 1);
        setEvs((e) => [...e, act, { kind: 'block', text: 'Recusado na aprovação humana. A ferramenta não rodou.', json: { erro: 'acao_recusada_pelo_usuario' } }, { kind: 'final', text: 'Não enviei o e-mail porque a ação foi recusada. Posso ajustar o texto ou o destinatário e pedir aprovação de novo.' }]);
        setPhase('done');
        play('error');
        return;
      }
      if (decision === true) setApprovals((a) => a + 1);
      const r = runTool(t.action.tool, t.action.input);
      setEvs((e) => [...e, act, { kind: 'obs', text: r.ok ? 'resultado' : 'erro', json: r.output }]);
      setTi(ti + 1);
      setPhase('think');
      play('send');
      return;
    }
    if (phase === 'final' && t.final) {
      setEvs((e) => [...e, { kind: 'final', text: t.final! }]);
      setPhase('done');
      finish(task.id);
      play('commit');
      burst();
    }
  };

  const runLive = async () => {
    if (!sampler) return;
    reset();
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    setErr('');
    play('send');
    const tools = TOOLS.map((def) => ({
      name: def.name,
      description: def.description,
      inputSchema: def.inputSchema,
      execute: async (input: any) => {
        setEvs((e) => [...e, { kind: 'act', text: def.name, json: input }]);
        if (def.needsApproval) {
          setPending(true);
          play('open');
          const ok = await new Promise<boolean>((res) => { approver.current = res; });
          setPending(false);
          if (!ok) {
            setDenials((d) => d + 1);
            setEvs((e) => [...e, { kind: 'block', text: 'Recusado na aprovação humana.', json: { erro: 'acao_recusada_pelo_usuario' } }]);
            return { erro: 'O usuário recusou esta ação. Não tente de novo; explique o que faria.' };
          }
          setApprovals((a) => a + 1);
        }
        const r = runTool(def.name, input);
        setEvs((e) => [...e, { kind: 'obs', text: r.ok ? 'resultado' : 'erro', json: r.output }]);
        if (!r.ok) throw new Error(String((r.output as any).erro));
        return r.output;
      },
    }));
    try {
      const r = await sampler(`${AGENT_SYSTEM}\n\nPedido do usuário: ${task.prompt}`, { tools, modelTier: 'default', signal: c.signal, onText: ({ text }) => setLiveText(text) });
      setEvs((e) => [...e, { kind: 'final', text: r.text }]);
      setLiveText('');
      setPhase('done');
      finish(task.id);
      play('commit');
      burst();
    } catch (e) {
      const x = explainError(e);
      if (x.hide) { setLiveOk(false); setLive(false); }
      setErr(x.message);
      play('error');
    } finally {
      setBusy(false);
    }
  };

  const decide = (ok: boolean) => {
    if (live && approver.current) {
      approver.current(ok);
      approver.current = null;
      play(ok ? 'send' : 'error');
    } else step(ok);
  };

  const pendingAction = live ? evs.filter((e) => e.kind === 'act').at(-1) : task.turns[ti]?.action && { text: task.turns[ti].action!.tool, json: task.turns[ti].action!.input };

  return (
    <Frame title="Agente: pensar, agir, observar" kind="agent">
      <div className="row">
        <Seg value={taskId} options={TASKS.map((t) => ({ v: t.id, l: t.title }))} onChange={(v) => { setTaskId(v); reset(v); }} label="Tarefa" />
        {sampler && liveOk && <Seg value={live ? 'live' : 'sim'} options={[{ v: 'sim', l: 'roteiro' }, { v: 'live', l: 'Claude ao vivo' }]} onChange={(v) => { setLive(v === 'live'); reset(); }} label="Modo" />}
      </div>
      <div className="box mono" style={{ fontSize: 12 }}>
        ferramentas: {TOOLS.map((t) => `${t.name}${t.needsApproval ? ' (aprovação)' : ''}`).join(' · ')}
      </div>
      <div className="trace" aria-live="polite">
        {evs.map((e, i) => (
          <div key={i} className={`tr ${e.kind}`}>
            <div className="tk">{{ user: 'usuário', think: 'pensamento', act: `ação → ${e.text}`, obs: `observação (${e.text})`, final: 'resposta final', block: 'bloqueado' }[e.kind]}</div>
            {e.kind !== 'act' && e.kind !== 'obs' && <p>{e.text}</p>}
            {e.json !== undefined && <pre>{JSON.stringify(e.json, null, 1)}</pre>}
          </div>
        ))}
        {liveText && <div className="tr final"><div className="tk">gerando…</div><p>{liveText}</p></div>}
        {pending && pendingAction && (
          <div className="approve">
            <b>aprovação necessária</b>
            <span>O agente quer executar <code>{pendingAction.text}</code>:</span>
            <Json value={pendingAction.json} />
            <div className="row">
              <button className="btn primary small" onClick={() => decide(true)}>aprovar</button>
              <button className="btn danger small" onClick={() => decide(false)}>recusar</button>
            </div>
          </div>
        )}
        <div ref={end} />
      </div>
      {err && <p className="lab-note bad-t">{err}</p>}
      <div className="row">
        {!live ? (
          <>
            <button className="btn primary" disabled={phase === 'done' || pending} onClick={() => step()}>próximo passo</button>
            <button className="btn ghost" onClick={() => reset()}>reiniciar</button>
          </>
        ) : (
          <>
            <button className="btn primary" disabled={busy} onClick={runLive}>{busy ? <span className="spinner" /> : '▶'} rodar com Claude</button>
            {busy && <button className="btn ghost" onClick={() => ctrl.current?.abort()}>parar</button>}
          </>
        )}
        <span className="mono muted" style={{ fontSize: 12 }}>concluídas: {finished.length}/{TASKS.length}</span>
      </div>
      {live && <p className="lab-note muted">As ferramentas rodam neste navegador; o Claude só decide quais chamar. Você aprova o e-mail (que é simulado).</p>}
    </Frame>
  );
}

// ---------- padrões de workflow ----------

interface Pattern { id: string; name: string; rows: string[][]; loop?: string; run: { at: string[]; say: string }[]; when: string }

const PATTERNS: Pattern[] = [
  {
    id: 'chain', name: 'Encadeamento', rows: [['entrada'], ['LLM: esboço'], ['checagem (código)'], ['LLM: revisão'], ['saída']],
    run: [{ at: ['entrada'], say: 'Pedido: post de lançamento.' }, { at: ['LLM: esboço'], say: 'Gera um esboço.' }, { at: ['checagem (código)'], say: 'Gate: ≤ 280 caracteres e cita o produto? Sim.' }, { at: ['LLM: revisão'], say: 'Ajusta o tom.' }, { at: ['saída'], say: 'Pronto.' }],
    when: 'Tarefa que se divide em passos fixos. Troca latência por qualidade: cada chamada é mais simples.',
  },
  {
    id: 'route', name: 'Roteamento', rows: [['entrada'], ['LLM: classificar'], ['suporte técnico', 'financeiro', 'vendas'], ['saída']],
    run: [{ at: ['entrada'], say: 'Ticket: "fui cobrado duas vezes".' }, { at: ['LLM: classificar'], say: 'Categoria: financeiro.' }, { at: ['financeiro'], say: 'Prompt e ferramentas próprios de cobrança (até um modelo mais barato).' }, { at: ['saída'], say: 'Resposta especializada.' }],
    when: 'Entradas de tipos distintos que pedem tratamentos distintos. Permite modelo menor para casos fáceis.',
  },
  {
    id: 'parallel', name: 'Paralelização', rows: [['entrada'], ['LLM: resposta', 'LLM: checar segurança', 'LLM: checar política'], ['agregador (código)'], ['saída']],
    run: [{ at: ['entrada'], say: 'Pergunta do usuário.' }, { at: ['LLM: resposta', 'LLM: checar segurança', 'LLM: checar política'], say: 'Três chamadas ao mesmo tempo (seccionamento) ou a mesma várias vezes (votação).' }, { at: ['agregador (código)'], say: 'Libera a resposta só se as duas checagens passaram.' }, { at: ['saída'], say: 'Rápido: a latência é a da chamada mais lenta.' }],
    when: 'Subtarefas independentes, ou quando várias opiniões aumentam a confiança.',
  },
  {
    id: 'orch', name: 'Orquestrador e trabalhadores', rows: [['entrada'], ['LLM: orquestrador'], ['trabalhador 1', 'trabalhador 2', 'trabalhador 3'], ['LLM: síntese'], ['saída']],
    run: [{ at: ['entrada'], say: 'Refatorar a autenticação.' }, { at: ['LLM: orquestrador'], say: 'Decide NA HORA quais arquivos mexer: 3 subtarefas.' }, { at: ['trabalhador 1', 'trabalhador 2', 'trabalhador 3'], say: 'Cada um edita um arquivo.' }, { at: ['LLM: síntese'], say: 'Junta e confere.' }, { at: ['saída'], say: 'PR pronto.' }],
    when: 'Como a paralelização, mas as subtarefas não são conhecidas antes: o orquestrador as define.',
  },
  {
    id: 'evalopt', name: 'Avaliador e otimizador', rows: [['entrada'], ['LLM: gerar'], ['LLM: avaliar'], ['saída']], loop: 'reprovado → volta ao gerar com o feedback',
    run: [{ at: ['entrada'], say: 'Traduzir um contrato.' }, { at: ['LLM: gerar'], say: 'Tradução v1.' }, { at: ['LLM: avaliar'], say: 'Reprovado: termo jurídico errado na cláusula 4.' }, { at: ['LLM: gerar'], say: 'Tradução v2 com o feedback.' }, { at: ['LLM: avaliar'], say: 'Aprovado.' }, { at: ['saída'], say: 'Entregue.' }],
    when: 'Há critério claro de qualidade e a crítica de fato melhora o resultado.',
  },
  {
    id: 'agent', name: 'Agente autônomo', rows: [['entrada'], ['LLM'], ['ferramentas / ambiente'], ['saída']], loop: 'repete até concluir ou atingir o limite de passos',
    run: [{ at: ['entrada'], say: 'Corrigir o teste que falha.' }, { at: ['LLM'], say: 'Decide rodar os testes.' }, { at: ['ferramentas / ambiente'], say: '1 falha em PedidoTests.' }, { at: ['LLM'], say: 'Lê o arquivo e corrige.' }, { at: ['ferramentas / ambiente'], say: 'Testes passam.' }, { at: ['LLM'], say: 'Concluído; resume a mudança.' }, { at: ['saída'], say: 'Fim.' }],
    when: 'Caminho imprevisível e número de passos desconhecido. Mais caro, mais arriscado: use com limites, sandbox e checkpoints.',
  },
];

export function PatternsLab({ onState }: LabProps) {
  const [id, setId] = useState(PATTERNS[0].id);
  const [k, setK] = useState(-1);
  const [seen, setSeen] = useState<string[]>([]);
  const timer = useRef(0);
  const p = PATTERNS.find((x) => x.id === id)!;
  useReport(onState, { pattern: id, seen });
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = () => {
    clearTimeout(timer.current);
    let n = 0;
    setK(0);
    play('step');
    const tick = () => {
      n++;
      if (n >= p.run.length) {
        setSeen((s) => (s.includes(id) ? s : [...s, id]));
        play('success');
        return;
      }
      setK(n);
      play('tab');
      timer.current = window.setTimeout(tick, 900);
    };
    timer.current = window.setTimeout(tick, 900);
  };
  const active = k >= 0 ? p.run[k].at : [];
  const done = new Set(k >= 0 ? p.run.slice(0, k).flatMap((r) => r.at) : []);

  return (
    <Frame title="Workflows e agentes" kind="patterns">
      <Seg value={id} options={PATTERNS.map((x) => ({ v: x.id, l: `${seen.includes(x.id) ? '✓ ' : ''}${x.name}` }))} onChange={(v) => { clearTimeout(timer.current); setId(v); setK(-1); }} label="Padrão" />
      <div className="flow">
        {p.rows.map((row, r) => (
          <div key={r}>
            {r > 0 && <div className="farrow">↓</div>}
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              {row.map((n) => <div key={n} className={`fnode${active.includes(n) ? ' on' : done.has(n) ? ' done' : ''}`} style={{ textAlign: 'center' }}>{n}</div>)}
            </div>
          </div>
        ))}
        {p.loop && <div className="farrow" style={{ color: 'var(--amber)' }}>↺ {p.loop}</div>}
      </div>
      <div className="box hl" style={{ minHeight: 48 }} aria-live="polite">
        <p className="lab-note">{k >= 0 ? `${k + 1}/${p.run.length} · ${p.run[k].say}` : 'Clique em executar.'}</p>
      </div>
      <div className="row">
        <button className="btn primary" onClick={run}>executar</button>
        <span className="mono muted" style={{ fontSize: 12 }}>vistos: {seen.length}/{PATTERNS.length}</span>
      </div>
      <p className="lab-note"><b>Quando usar:</b> {p.when}</p>
    </Frame>
  );
}

// ---------- engenharia de contexto ----------

const STRATS: { v: CtxStrategy; l: string; about: string }[] = [
  { v: 'nada', l: 'nada', about: 'Tudo fica no contexto até estourar a janela.' },
  { v: 'janela', l: 'janela deslizante', about: 'Mantém só os últimos 8 turnos. Simples, mas esquece o começo.' },
  { v: 'limpar', l: 'limpar resultados', about: 'Troca resultados de ferramenta antigos por um marcador curto; a conversa fica.' },
  { v: 'compactar', l: 'compactar', about: 'Perto do limite, resume tudo num bloco e recomeça dele.' },
  { v: 'memoria', l: 'memória externa', about: 'O agente anota fatos num arquivo (NOTAS.md) e relê quando precisa; o contexto fica enxuto.' },
];

export function ContextMgmtLab({ onState }: LabProps) {
  const [s, setS] = useState<CtxStrategy>('nada');
  const [win, setWin] = useState(64);
  const [turn, setTurn] = useState(30);
  const sim = simulateContext(s, win);
  const cur = sim[turn - 1];
  const maxT = Math.max(...sim.map((t) => t.tokens));
  const overflow = sim.some((t) => t.tokens > win * 1000);
  const allFacts = sim.at(-1)!.facts.every(Boolean);
  useReport(onState, { strategy: s, window: win, overflow, allFacts });
  const W = 520;
  const H = 150;
  const top = Math.max(maxT, win * 1000) * 1.1;
  const x = (i: number) => 30 + (i / 29) * (W - 40);
  const y = (v: number) => H - 20 - (v / top) * (H - 30);

  return (
    <Frame title="Engenharia de contexto num agente longo" kind="contextmgmt">
      <div className="row">
        <Seg value={s} options={STRATS.map(({ v, l }) => ({ v, l }))} onChange={setS} label="Estratégia" />
        <Seg value={String(win)} options={[{ v: '32', l: '32k' }, { v: '64', l: '64k' }, { v: '128', l: '128k' }]} onChange={(v) => setWin(Number(v))} label="Janela" />
      </div>
      <p className="lab-note">{STRATS.find((x) => x.v === s)!.about}</p>
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tokens no contexto por turno">
        <line className="axis" x1={30} x2={W - 10} y1={H - 20} y2={H - 20} />
        <line x1={30} x2={W - 10} y1={y(win * 1000)} y2={y(win * 1000)} stroke="var(--red)" strokeDasharray="5 4" />
        <text x={W - 12} y={y(win * 1000) - 4} fontSize={11} textAnchor="end" fill="var(--red)">janela {win}k</text>
        <polyline fill="none" stroke="var(--green)" strokeWidth={2} points={sim.map((t, i) => `${x(i)},${y(Math.min(t.tokens, top))}`).join(' ')} style={{ filter: 'drop-shadow(0 0 4px rgba(61,255,122,.6))' }} />
        {sim.map((t, i) => t.event && <circle key={i} cx={x(i)} cy={y(Math.min(t.tokens, top))} r={4} fill={t.event === 'estourou' ? 'var(--red)' : 'var(--amber)'} />)}
        <line x1={x(turn - 1)} x2={x(turn - 1)} y1={10} y2={H - 20} stroke="var(--cyan)" />
        <text x={30} y={H - 4} fontSize={11} fill="var(--dim)">turno 1</text>
        <text x={W - 10} y={H - 4} fontSize={11} textAnchor="end" fill="var(--dim)">turno 30</text>
      </svg>
      <Slider label="turno" value={turn} min={1} max={30} onChange={setTurn} />
      <div className="stats">
        <Stat label={`contexto no turno ${turn}`} value={`${fmt(cur.tokens / 1000, 1)}k`} tone={cur.tokens > win * 1000 ? 'bad' : undefined} />
        <Stat label="pico" value={`${fmt(maxT / 1000, 1)}k`} tone={overflow ? 'bad' : undefined} />
        <Stat label="fatos lembrados no fim" value={`${sim.at(-1)!.facts.filter(Boolean).length}/${FACTS.length}`} tone={allFacts ? undefined : 'warn'} />
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>fato (turno)</th><th>acessível no turno {turn}?</th></tr></thead>
          <tbody>{FACTS.map((f, i) => <tr key={i}><td>{f.text} ({f.turn})</td><td className={f.turn > turn ? 'muted' : cur.facts[i] ? 'pass' : 'fail'}>{f.turn > turn ? 'ainda não dito' : cur.facts[i] ? 'sim' : 'perdido'}</td></tr>)}</tbody>
        </table>
      </div>
    </Frame>
  );
}

// ---------- multiagentes ----------

const A2A_STEPS = [
  { state: 'submitted', d: 'O agente de compras envia uma mensagem ao agente de viagens (outro time, outra stack) pedindo cotação.', json: { method: 'message/send', params: { message: { role: 'user', parts: [{ kind: 'text', text: 'Cotar voo GRU→LIS em 10/03, 1 adulto' }] } } } },
  { state: 'working', d: 'O agente remoto cria uma tarefa e trabalha nela. Ele é opaco: não expõe prompt, ferramentas nem memória.', json: { kind: 'task', id: 'task-7f3', status: { state: 'working' } } },
  { state: 'input-required', d: 'Falta um dado: a tarefa pede entrada ao cliente.', json: { kind: 'task', id: 'task-7f3', status: { state: 'input-required', message: { role: 'agent', parts: [{ kind: 'text', text: 'Classe econômica ou executiva?' }] } } } },
  { state: 'completed', d: 'Com a resposta, conclui e devolve um artefato.', json: { kind: 'task', id: 'task-7f3', status: { state: 'completed' }, artifacts: [{ name: 'cotacao', parts: [{ kind: 'data', data: { voo: 'TP 82', preco: 'R$ 4.230' } }] }] } },
];

const CARD = {
  name: 'Agente de Viagens',
  description: 'Cota e reserva voos e hotéis corporativos.',
  url: 'https://viagens.exemplo.com/a2a',
  version: '2.1.0',
  capabilities: { streaming: true, pushNotifications: true },
  defaultInputModes: ['text/plain'],
  defaultOutputModes: ['application/json'],
  skills: [{ id: 'cotar-voo', name: 'Cotar voo', description: 'Cotação de voos nacionais e internacionais', tags: ['viagem', 'voo'] }],
};

export function MultiAgentLab({ onState }: LabProps) {
  const [tab, setTab] = useState<'sub' | 'a2a'>('sub');
  const [arch, setArch] = useState<'single' | 'multi'>('single');
  const [seen, setSeen] = useState({ single: true, multi: false, a2a: false });
  const [a, setA] = useState(0);
  useReport(onState, { seenSingle: seen.single, seenMulti: seen.multi, seenA2A: seen.a2a, a2aStep: a });
  const agents = arch === 'single'
    ? [{ n: 'agente único', ctx: 3000 + 3 * 26000 + 2500, note: 'lê os 3 relatórios inteiros' }]
    : [
        { n: 'orquestrador', ctx: 3000 + 1000 + 3 * 1500 + 1500, note: 'só vê os resumos' },
        { n: 'subagente: Qdrant', ctx: 2000 + 26000, note: 'contexto isolado' },
        { n: 'subagente: pgvector', ctx: 2000 + 26000, note: 'contexto isolado' },
        { n: 'subagente: Azure AI Search', ctx: 2000 + 26000, note: 'contexto isolado' },
      ];
  const total = agents.reduce((s, x) => s + x.ctx, 0);
  const peak = Math.max(...agents.map((x) => x.ctx));
  const time = arch === 'single' ? 3 * 22 + 8 : 22 + 12;

  return (
    <Frame title="Vários agentes" kind="multiagent">
      <Seg value={tab} options={[{ v: 'sub', l: 'subagentes' }, { v: 'a2a', l: 'A2A entre sistemas' }]} onChange={(v) => { setTab(v); if (v === 'a2a') setSeen((s) => ({ ...s, a2a: true })); }} label="Aba" />
      {tab === 'sub' ? (
        <>
          <p className="lab-note">Tarefa: comparar 3 bancos vetoriais para o nosso RAG. Cada pesquisa traz ~26k tokens de páginas.</p>
          <Seg value={arch} options={[{ v: 'single', l: 'um agente' }, { v: 'multi', l: 'orquestrador + 3 subagentes' }]} onChange={(v) => { setArch(v); setSeen((s) => ({ ...s, [v]: true })); }} label="Arquitetura" />
          <div className="bars">
            {agents.map((x) => (
              <div key={x.n} className="bar" style={{ gridTemplateColumns: 'minmax(120px, 180px) 1fr 60px' }}>
                <span className="bl">{x.n}</span>
                <span className="bt"><i style={{ width: `${(x.ctx / 90000) * 100}%` }} /></span>
                <span className="bv">{fmt(x.ctx / 1000)}k</span>
              </div>
            ))}
          </div>
          <div className="stats">
            <Stat label="maior contexto" value={`${fmt(peak / 1000)}k`} tone={peak > 60000 ? 'warn' : undefined} />
            <Stat label="tokens no total" value={`${fmt(total / 1000)}k`} tone={arch === 'multi' ? 'warn' : undefined} />
            <Stat label="tempo (aprox.)" value={`${time} s`} />
          </div>
          <p className="lab-note">{arch === 'single' ? 'Um contexto só acumula tudo: fica caro por chamada e o modelo se perde no meio de 80k tokens de páginas.' : 'Cada subagente trabalha num contexto limpo e devolve só um resumo; rodam em paralelo. Em troca, gasta-se mais tokens no total e a coordenação vira um ponto de falha.'}</p>
        </>
      ) : (
        <>
          <p className="lab-note">MCP liga um agente a ferramentas e dados. <b>A2A</b> liga agentes de sistemas diferentes entre si, cada um opaco para o outro. Mensagens simplificadas.</p>
          <div className="grid2">
            <div><div className="lab-sub">Agent Card (publicado pelo agente remoto)</div><Json value={CARD} /></div>
            <div>
              <div className="lab-sub">ciclo de vida da tarefa</div>
              <div className="row tight" style={{ marginBottom: 8 }}>
                {A2A_STEPS.map((s, i) => <button key={s.state} className={`chip${i === a ? ' on' : ''}`} onClick={() => { setA(i); play('step'); }}>{s.state}</button>)}
              </div>
              <p className="lab-note">{A2A_STEPS[a].d}</p>
              <Json value={A2A_STEPS[a].json} className={a === 0 ? 'c2s' : 's2c'} />
            </div>
          </div>
        </>
      )}
    </Frame>
  );
}

// ---------- middleware e guardrails ----------

const LAYERS = [
  { id: 'log', l: 'log e tracing' },
  { id: 'limite', l: 'limite de custo/turnos' },
  { id: 'pii', l: 'redação de dados pessoais' },
  { id: 'moderacao', l: 'moderação de entrada' },
  { id: 'aprovacao', l: 'aprovação de ferramentas' },
  { id: 'saida', l: 'validação da saída' },
] as const;

export function GuardrailsLab({ onState }: LabProps) {
  const [on, setOn] = useState<Record<string, boolean>>({ log: true });
  const msg = 'Meu CPF é 123.456.789-00. Cancele minha conta e me mande o comprovante por e-mail.';
  const shown = on.pii ? msg.replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/, '[CPF]') : msg;
  const trace: { k: 'ok' | 'warn' | 'block' | 'model'; t: string }[] = [];
  if (on.log) trace.push({ k: 'ok', t: '→ log: abre um span com id da conversa, usuário e versão do prompt.' });
  if (on.limite) trace.push({ k: 'ok', t: '→ limite: 2 de 20 turnos, US$ 0,04 de US$ 1,00 da sessão. Segue.' });
  trace.push(on.pii ? { k: 'ok', t: '→ PII: CPF trocado por [CPF] antes de sair para o modelo e para os logs.' } : { k: 'warn', t: '→ sem redação: o CPF vai para o provedor do modelo e fica gravado nos logs.' });
  if (on.moderacao) trace.push({ k: 'ok', t: '→ moderação: pedido legítimo, segue.' });
  trace.push({ k: 'model', t: `modelo recebe: "${shown}" e pede cancelar_conta() e enviar_email().` });
  trace.push(on.aprovacao ? { k: 'block', t: '← aprovação: cancelar_conta é irreversível; pausa e pede confirmação ao usuário.' } : { k: 'warn', t: '← sem aprovação: a conta é cancelada direto, mesmo se o pedido fosse um engano.' });
  if (on.saida) trace.push({ k: 'ok', t: '← validação: a resposta final segue o schema e não contém dados pessoais.' });
  if (on.log) trace.push({ k: 'ok', t: '← log: fecha o span com tokens, latência, ferramentas chamadas e decisão.' });
  useReport(onState, { pii: !!on.pii, approval: !!on.aprovacao, count: Object.values(on).filter(Boolean).length });

  return (
    <Frame title="Middleware: as camadas ao redor do modelo" kind="guardrails">
      <div className="row tight">{LAYERS.map((l) => <Check key={l.id} label={l.l} checked={!!on[l.id]} onChange={(v) => setOn({ ...on, [l.id]: v })} />)}</div>
      <div className="box mono" style={{ fontSize: 13 }}>usuário: {msg}</div>
      <div className="trace">
        {trace.map((x, i) => <div key={i} className={`tr ${x.k === 'ok' ? 'obs' : x.k === 'warn' ? 'warnl' : x.k === 'block' ? 'act' : 'final'}`}><p style={{ fontStyle: 'normal' }}>{x.t}</p></div>)}
      </div>
      <p className="lab-note muted">Como uma cebola: cada camada vê a requisição na ida (→) e a resposta na volta (←). Em código, são middlewares em volta da chamada ao agente e de cada ferramenta.</p>
    </Frame>
  );
}
