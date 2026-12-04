import { useMemo, useState } from 'react';
import { buildPrompt, chains, FEW_EXAMPLES, fewShotRun, majority, PROMPT_PARTS, promptScore, simulatedOutput, votingAccuracy } from '../ai/sims';
import { validate } from '../ai/schema';
import { fmt } from '../ai/text';
import type { QuizQuestion } from '../course/types';
import { play } from '../sound';
import { Bars, Check, Frame, Json, LiveRun, Slider, Stat, useReport, type LabProps } from './kit';

// ---------- construtor de prompt ----------

export function PromptLab({ onState, params }: LabProps) {
  const initial = (params?.on as string[] | undefined) ?? ['tarefa'];
  const [on, setOn] = useState<Set<string>>(new Set(initial));
  const [ranLive, setRanLive] = useState(false);
  const score = promptScore(on);
  const { system, user } = buildPrompt(on);
  const out = simulatedOutput(on);
  useReport(onState, { parts: [...on].sort(), score, ranLive });
  const toggle = (id: string, v: boolean) => {
    const n = new Set(on);
    if (v) n.add(id);
    else n.delete(id);
    setOn(n);
  };

  return (
    <Frame title="Anatomia de um prompt" kind="prompt">
      <div className="row tight">
        {PROMPT_PARTS.map((p) => <Check key={p.id} label={p.label} checked={on.has(p.id)} onChange={(v) => toggle(p.id, v)} />)}
      </div>
      <div className="grid2">
        <div className="box">
          <div className="lab-sub">prompt montado</div>
          {system && <pre className="json" style={{ maxHeight: 120 }}><span className="k">system:</span> {system}</pre>}
          <pre className="json" style={{ marginTop: system ? 6 : 0, whiteSpace: 'pre-wrap' }}><span className="k">user:</span> {user}</pre>
        </div>
        <div className="box hl">
          <div className="lab-sub">saída (simulada) <span className="sp" /> qualidade {score}%</div>
          <div className="meter" style={{ marginBottom: 8 }}><i style={{ width: `${score}%` }} /></div>
          <pre className="json" style={{ whiteSpace: 'pre-wrap', color: 'var(--bright)' }} key={out}>{out}</pre>
        </div>
      </div>
      <LiveRun
        label="rodar este prompt"
        build={() => [{ role: 'user', content: (system ? `${system}\n\n` : '') + user }]}
        onDone={() => setRanLive(true)}
      />
      <p className="lab-note muted">A saída simulada muda conforme as partes; no Claude ao vivo, compare você mesmo ligando e desligando partes.</p>
    </Frame>
  );
}

// ---------- few-shot ----------

export function FewShotLab({ onState }: LabProps) {
  const [sel, setSel] = useState<number[]>([]);
  const examples = sel.map((i) => FEW_EXAMPLES[i]);
  const r = fewShotRun(examples);
  const labels = [...new Set(examples.map((e) => e.label))];
  useReport(onState, { examples: sel.length, accuracy: r.accuracy, formatOk: r.formatOk, onlyLabel: labels.length === 1 ? labels[0] : '' });

  return (
    <Frame title="Zero-shot vs. few-shot" kind="fewshot">
      <div className="box">
        <div className="lab-sub">exemplos no prompt ({sel.length})</div>
        <div className="row tight" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          {FEW_EXAMPLES.map((e, i) => (
            <Check key={i} checked={sel.includes(i)} onChange={(v) => setSel(v ? [...sel, i].sort() : sel.filter((x) => x !== i))} label={<span>“{e.text}” → <b>{e.label}</b></span>} />
          ))}
        </div>
      </div>
      <div className="stats">
        <Stat label="saída aproveitável" value={`${fmt(r.accuracy * 100)}%`} tone={r.accuracy < 0.7 ? 'warn' : undefined} />
        <Stat label="formato exato" value={`${fmt(r.formatOk * 100)}%`} />
        <Stat label="sentido certo" value={`${fmt(r.semantic * 100)}%`} />
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>avaliação</th><th>saída do modelo</th><th>esperado</th></tr></thead>
          <tbody>
            {r.rows.map((x, i) => (
              <tr key={i}>
                <td>{x.text}</td>
                <td className="mono" style={{ color: x.out.raw === x.label ? 'var(--green)' : x.out.label === x.label ? 'var(--amber)' : 'var(--red)' }}>{x.out.raw}</td>
                <td className="mono muted">{x.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="lab-note muted">Verde: um parser aproveita direto. Amarelo: sentido certo, formato errado. Vermelho: errado. "Modelo" de brinquedo, mas os efeitos (formato e viés de rótulo) são os mesmos dos LLMs.</p>
    </Frame>
  );
}

// ---------- autoconsistência ----------

export function ConsistencyLab({ onState }: LabProps) {
  const [n, setN] = useState(1);
  const [p, setP] = useState(0.45);
  const [seed, setSeed] = useState(0);
  const [runs, setRuns] = useState(0);
  const answers = useMemo(() => chains(n, p, seed * 101 + 5), [n, p, seed]);
  const vote = majority(answers);
  const tally = answers.reduce<Record<number, number>>((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {});
  const curve = useMemo(() => [1, 3, 5, 7, 9, 11, 15].map((k) => ({ k, acc: votingAccuracy(k, p, 300) })), [p]);
  useReport(onState, { n, p, runs, correct: vote === 42 });

  return (
    <Frame title="Autoconsistência: várias cadeias, uma votação" kind="consistency">
      <div className="box mono" style={{ fontSize: 13 }}>Problema: Uma loja tinha 23 caixas, recebeu 4 lotes de 6 e despachou 5. Quantas caixas ficaram? <span className="muted">(resposta: 42)</span></div>
      <Slider label="cadeias (N)" value={n} min={1} max={15} step={2} onChange={setN} />
      <Slider label="acerto de 1 cadeia" value={p} min={0.2} max={0.9} step={0.05} onChange={setP} fmt={(v) => `${Math.round(v * 100)}%`} />
      <div className="row">
        <button className="btn primary" onClick={() => { setSeed((s) => s + 1); setRuns((r) => r + 1); play('send'); }}>gerar {n} {n === 1 ? 'cadeia' : 'cadeias'}</button>
        <span className="mono" style={{ fontSize: 13 }}>voto: <b className={vote === 42 ? 'ok-t' : 'bad-t'}>{vote}</b></span>
      </div>
      <div className="row tight">
        {answers.map((x, i) => <span key={`${seed}-${i}`} className="chip static" style={{ borderColor: x === 42 ? 'var(--green)' : 'var(--red)' }}>#{i + 1} → {x}</span>)}
      </div>
      <Bars items={Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: `resposta ${k}`, v: v / n, top: Number(k) === vote }))} max={1} />
      <div className="box">
        <div className="lab-sub">acerto da votação × N (300 simulações)</div>
        <Bars items={curve.map((c) => ({ label: `N = ${c.k}`, v: c.acc, top: c.k === n }))} max={1} />
      </div>
      <p className="lab-note muted">Funciona porque os erros se espalham entre respostas diferentes, enquanto os acertos convergem. Custa N vezes mais tokens.</p>
    </Frame>
  );
}

// ---------- saída estruturada ----------

const TICKET_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['categoria', 'urgencia', 'resumo'],
  properties: {
    categoria: { type: 'string', enum: ['cobranca', 'acesso', 'bug', 'vendas', 'cancelamento'] },
    urgencia: { type: 'integer', minimum: 1, maximum: 5 },
    resumo: { type: 'string' },
    pedido: { type: 'string' },
  },
};

const OUTS: Record<string, string> = {
  prosa: 'Claro! Esse ticket parece ser sobre cobrança, com urgência alta. O cliente foi cobrado duas vezes.',
  'quase JSON': '```json\n{"categoria": "Cobrança", "urgencia": "alta", "resumo": "cobrado duas vezes",}\n```',
  'JSON errado': '{"categoria": "financeiro", "urgencia": 9, "resumo": "Cobrança duplicada no cartão", "sentimento": "irritado"}',
};

export function StructuredLab({ onState }: LabProps) {
  const [text, setText] = useState(OUTS['quase JSON']);
  const [edited, setEdited] = useState(false);
  let parsed: unknown = undefined;
  let parseErr = '';
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    parseErr = (e as Error).message;
  }
  const errs = parseErr ? [] : validate(parsed, TICKET_SCHEMA);
  const valid = !parseErr && errs.length === 0;
  useReport(onState, { valid, edited, errors: parseErr ? 1 : errs.length });

  return (
    <Frame title="Saída estruturada e validação" kind="structured">
      <div className="grid2">
        <div>
          <div className="lab-sub">schema esperado</div>
          <Json value={TICKET_SCHEMA} />
        </div>
        <div>
          <div className="lab-sub">saída do modelo (edite)</div>
          <div className="row tight" style={{ marginBottom: 6 }}>
            {Object.keys(OUTS).map((k) => <button key={k} className={`chip${OUTS[k] === text ? ' on' : ''}`} onClick={() => { setText(OUTS[k]); play('tab'); }}>{k}</button>)}
          </div>
          <textarea className="field" rows={8} value={text} onChange={(e) => { setText(e.target.value); setEdited(true); }} spellCheck={false} aria-label="Saída do modelo" />
        </div>
      </div>
      <div className={`box ${valid ? 'hl' : 'bad'}`} aria-live="polite">
        {valid ? (
          <p className="lab-note ok-t">✓ JSON válido no schema: o código seguinte pode usar sem medo.</p>
        ) : parseErr ? (
          <p className="lab-note bad-t">✗ Não é JSON: {parseErr}</p>
        ) : (
          errs.map((e, i) => <p key={i} className="lab-note bad-t">✗ <code>{e.path}</code> {e.message}</p>)
        )}
      </div>
      <p className="lab-note muted">Na prática: peça JSON com o schema no prompt, use o recurso de saídas estruturadas da API quando existir, valide sempre e, se falhar, devolva o erro ao modelo e peça para corrigir.</p>
    </Frame>
  );
}

// ---------- quiz ----------

export function QuizLab({ onState, params }: LabProps) {
  const qs = (params?.questions as QuizQuestion[]) ?? [];
  const [ans, setAns] = useState<Record<number, number>>({});
  const correct = qs.filter((q, i) => ans[i] === q.answer).length;
  useReport(onState, { answered: Object.keys(ans).length, correct, total: qs.length });
  return (
    <Frame title={String(params?.title ?? 'Verificação')} kind="quiz">
      {qs.map((q, i) => {
        const a = ans[i];
        return (
          <div key={i} className="quiz-q">
            <p>{i + 1}. {q.q}</p>
            <div className="quiz-opts">
              {q.options.map((o, j) => (
                <button
                  key={j}
                  disabled={a !== undefined}
                  className={a !== undefined && j === q.answer ? 'right' : a === j ? 'wrong' : ''}
                  onClick={() => { setAns({ ...ans, [i]: j }); play(j === q.answer ? 'success' : 'error'); }}
                >
                  {o}
                </button>
              ))}
            </div>
            {a !== undefined && <div className="quiz-why">{a === q.answer ? 'Isso. ' : 'Não exatamente. '}{q.why}</div>}
          </div>
        );
      })}
      <div className="row">
        <span className="mono">{correct}/{qs.length} corretas</span>
        <button className="btn small ghost" onClick={() => setAns({})}>refazer</button>
      </div>
    </Frame>
  );
}
