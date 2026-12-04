import { useMemo, useState } from 'react';
import { applySampling, entropy, histogram, nextDist, sampleFrom, SKY_LOGITS, train } from '../ai/lm';
import { BPE_CORPUS, encode, tokenId, trainBPE } from '../ai/bpe';
import { fmt, rng } from '../ai/text';
import { play } from '../sound';
import { Bars, Check, Frame, Seg, Slider, Stat, useReport, type LabProps } from './kit';

// ---------- próximo token ----------

const MODEL = train();
const SEEDS = ['o modelo', 'o gato', 'o agente', 'o céu', 'a rede'];

export function NextTokenLab({ onState }: LabProps) {
  const [seed, setSeed] = useState(SEEDS[0]);
  const [gen, setGen] = useState<string[]>([]);
  const [sampled, setSampled] = useState(0);
  const [roll, setRoll] = useState(1);
  const ctx = [...seed.split(' '), ...gen];
  const finished = gen.at(-1) === '.';
  const { dist, order } = nextDist(MODEL, ctx);
  useReport(onState, { generated: gen.length, finished, sampled, seed });

  const add = (w: string) => {
    if (finished) return;
    play(w === '.' ? 'success' : 'key');
    setGen((g) => [...g, w]);
  };
  const sample = () => {
    const r = rng(roll * 7919 + gen.length)();
    setRoll((x) => x + 1);
    setSampled((n) => n + 1);
    add(sampleFrom(dist, r));
  };
  const usedCtx = order === 3 ? ctx.slice(-2) : order === 2 ? ctx.slice(-1) : [];

  return (
    <Frame title="Próxima palavra" kind="nexttoken">
      <div>
        <div className="lab-sub">contexto inicial</div>
        <div className="row tight">
          {SEEDS.map((s) => (
            <button key={s} className={`chip${s === seed ? ' on' : ''}`} onClick={() => { setSeed(s); setGen([]); play('tab'); }}>{s}</button>
          ))}
        </div>
      </div>
      <div className="box hl" aria-live="polite">
        <div className="toks">
          {ctx.map((w, i) => (
            <span key={i} className="tok" style={{ outline: usedCtx.length && i >= ctx.length - usedCtx.length ? '1px solid var(--green)' : undefined }}>{w}</span>
          ))}
          {!finished && <span className="tok" style={{ borderStyle: 'dashed', borderColor: 'var(--green)' }}>?</span>}
        </div>
      </div>
      <p className="lab-note">
        {order === 3 && <>Olhando as <b>2 últimas palavras</b> ("{usedCtx.join(' ')}"), estas continuações apareceram no corpus:</>}
        {order === 2 && <>Não há dados para as 2 últimas; usando só <b>"{usedCtx[0]}"</b>:</>}
        {order === 1 && <>Sem dados para o contexto; usando a frequência geral das palavras:</>}
      </p>
      {!finished ? (
        <Bars items={dist.slice(0, 8).map((d, i) => ({ label: d.token, v: d.p, top: i === 0 }))} max={1} onPick={add} />
      ) : (
        <p className="lab-note ok-t">Frase completa. Recomece ou troque o contexto.</p>
      )}
      <div className="row">
        <button className="btn" disabled={finished} onClick={() => add(dist[0].token)}>mais provável</button>
        <button className="btn" disabled={finished} onClick={sample}>sortear pela probabilidade</button>
        <button className="btn ghost" onClick={() => { setGen([]); play('power-off'); }}>recomeçar</button>
      </div>
      <p className="lab-note muted">Clique numa barra para escolher a palavra você mesmo. Corpus: {fmt(MODEL.total)} palavras, {fmt(MODEL.uni.size)} distintas.</p>
    </Frame>
  );
}

// ---------- tokenizador ----------

const PRESETS: Record<string, string> = {
  português: 'Os modelos de linguagem prevêem o próximo token.',
  inglês: 'Language models predict the next token.',
  código: 'public async Task<IActionResult> Get(int id) => Ok(await _repo.FindAsync(id));',
  números: 'O total foi 1234567,89 em 2026.',
  'palavra rara': 'Inconstitucionalissimamente, otorrinolaringologista.',
};

export function TokenizerLab({ onState, params }: LabProps) {
  const [text, setText] = useState(PRESETS.português);
  const [merges, setMerges] = useState(Number(params?.merges ?? 120));
  const [ids, setIds] = useState(false);
  const table = useMemo(() => trainBPE(BPE_CORPUS, 300), []);
  const toks = useMemo(() => encode(text, table.slice(0, merges)), [text, merges, table]);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const perWord = words ? toks.length / words : 0;
  useReport(onState, { tokens: toks.length, chars: [...text].length, words, merges, perWord: Math.round(perWord * 100) / 100, preset: Object.entries(PRESETS).find(([, v]) => v === text)?.[0] ?? 'livre' });

  return (
    <Frame title="Tokenizador BPE" kind="tokenizer">
      <div className="row tight">
        {Object.keys(PRESETS).map((k) => (
          <button key={k} className={`chip${PRESETS[k] === text ? ' on' : ''}`} onClick={() => { setText(PRESETS[k]); play('tab'); }}>{k}</button>
        ))}
      </div>
      <textarea className="field" rows={2} value={text} onChange={(e) => setText(e.target.value)} aria-label="Texto para tokenizar" spellCheck={false} />
      <Slider label="merges" value={merges} min={0} max={300} onChange={setMerges} />
      <div className="box">
        <div className="toks" aria-label="Tokens">
          {toks.map((t, i) => (
            <span key={i} className="tok" title={`id ${tokenId(t)}`}>
              {t.replace(/▁/g, '·')}
              {ids && <small>{tokenId(t)}</small>}
            </span>
          ))}
        </div>
      </div>
      <div className="stats">
        <Stat label="caracteres" value={fmt([...text].length)} />
        <Stat label="palavras" value={fmt(words)} />
        <Stat label="tokens" value={fmt(toks.length)} />
        <Stat label="tokens/palavra" value={fmt(perWord, 2)} tone={perWord > 2 ? 'warn' : undefined} />
      </div>
      <div className="row">
        <Check label="mostrar ids" checked={ids} onChange={setIds} />
        <span className="muted mono" style={{ fontSize: 12 }}>· marca o espaço antes da palavra</span>
      </div>
      <p className="lab-note muted">Treinado com {fmt(table.length)} merges num corpus pequeno em português. Com 0 merges cada caractere é um token; cada merge junta o par vizinho mais frequente.</p>
    </Frame>
  );
}

// ---------- amostragem ----------

export function SamplingLab({ onState }: LabProps) {
  const [t, setT] = useState(1);
  const [k, setK] = useState(0);
  const [p, setP] = useState(1);
  const [hist, setHist] = useState<Record<string, number> | null>(null);
  const [runs, setRuns] = useState(0);
  const dist = applySampling(SKY_LOGITS, { temperature: t, topK: k, topP: p });
  const kept = dist.filter((d) => d.kept).length;
  const H = entropy(dist.map((d) => d.p));
  useReport(onState, { temperature: t, topK: k, topP: p, kept, entropy: Math.round(H * 100) / 100, runs });

  const run = () => {
    setRuns((r) => r + 1);
    setHist(histogram(dist, 100, runs + 11));
    play('send');
  };

  return (
    <Frame title="Amostragem: temperatura, top-k, top-p" kind="sampling">
      <div className="box hl mono">O céu está <span className="ok-t">___</span></div>
      <Slider label="temperatura" value={t} min={0} max={2} step={0.05} onChange={(v) => { setT(v); setHist(null); }} fmt={(v) => v.toFixed(2)} />
      <Slider label="top-k" value={k} min={0} max={10} onChange={(v) => { setK(v); setHist(null); }} fmt={(v) => (v ? String(v) : 'off')} />
      <Slider label="top-p" value={p} min={0.05} max={1} step={0.05} onChange={(v) => { setP(v); setHist(null); }} fmt={(v) => (v >= 1 ? 'off' : v.toFixed(2))} />
      <Bars items={dist.map((d, i) => ({ label: d.token, v: d.p, off: !d.kept, top: i === 0 }))} max={1} />
      <div className="stats">
        <Stat label="candidatos" value={kept} />
        <Stat label="entropia (bits)" value={fmt(H, 2)} />
        <Stat label="modo" value={t === 0 ? 'greedy' : 'amostra'} />
      </div>
      <div className="row">
        <button className="btn" onClick={run}>sortear 100 vezes</button>
        {hist && (
          <span className="mono" style={{ fontSize: 13 }}>
            {Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ×${n}`).join(' · ')}
          </span>
        )}
      </div>
      <p className="lab-note muted">Logits fixos de exemplo. A temperatura divide os logits antes do softmax; top-k e top-p cortam a cauda e renormalizam o que sobra.</p>
    </Frame>
  );
}

// ---------- janela de contexto e custo ----------

const WINDOWS = [8000, 32000, 128000, 200000, 1000000];
const SEGS = [
  { id: 'sys', l: 'system prompt', c: '#3dff7a' },
  { id: 'tools', l: 'definições de ferramentas', c: '#5ce1e6' },
  { id: 'hist', l: 'histórico', c: '#ffd166' },
  { id: 'docs', l: 'documentos (RAG)', c: '#be8cff' },
  { id: 'out', l: 'reservado p/ resposta', c: '#ff7896' },
] as const;

export function ContextLab({ onState }: LabProps) {
  const [win, setWin] = useState(128000);
  const [v, setV] = useState<Record<string, number>>({ sys: 2000, tools: 3000, hist: 12000, docs: 60000, out: 4000 });
  const [pin, setPin] = useState(3);
  const [pout, setPout] = useState(15);
  const [calls, setCalls] = useState(2000);
  const input = v.sys + v.tools + v.hist + v.docs;
  const used = input + v.out;
  const overflow = used > win;
  const costCall = (input * pin + v.out * pout) / 1e6;
  const monthly = costCall * calls * 30;
  useReport(onState, { window: win, used, overflow, output: v.out, docs: v.docs, monthly: Math.round(monthly) });

  return (
    <Frame title="Janela de contexto e custo" kind="context">
      <div className="row">
        <span className="mono muted" style={{ fontSize: 12 }}>janela do modelo</span>
        <Seg value={String(win)} options={WINDOWS.map((w) => ({ v: String(w), l: w >= 1e6 ? '1M' : `${w / 1000}k` }))} onChange={(x) => setWin(Number(x))} label="Janela" />
      </div>
      <div className="stack" aria-label={`${fmt(used)} de ${fmt(win)} tokens`}>
        {SEGS.map((s) => <i key={s.id} style={{ width: `${(Math.min(v[s.id], win) / Math.max(win, used)) * 100}%`, background: s.c }} title={s.l} />)}
        {overflow && <span className="over" style={{ width: `${((used - win) / used) * 100}%` }} />}
      </div>
      <div className="legend">{SEGS.map((s) => <span key={s.id}><i style={{ background: s.c }} />{s.l}</span>)}</div>
      {SEGS.map((s) => (
        <Slider key={s.id} label={s.l} value={v[s.id]} min={0} max={s.id === 'docs' ? 400000 : s.id === 'hist' ? 100000 : 16000} step={s.id === 'docs' || s.id === 'hist' ? 1000 : 250} onChange={(x) => setV({ ...v, [s.id]: x })} fmt={(x) => `${fmt(x / 1000, 1)}k`} />
      ))}
      <div className="stats">
        <Stat label="tokens usados" value={`${fmt(used / 1000, 1)}k`} tone={overflow ? 'bad' : used > win * 0.7 ? 'warn' : undefined} />
        <Stat label="ocupação" value={`${fmt((used / win) * 100)}%`} tone={overflow ? 'bad' : undefined} />
        <Stat label="custo/chamada" value={`US$ ${fmt(costCall, 3)}`} />
        <Stat label="custo/mês" value={`US$ ${fmt(monthly)}`} />
      </div>
      {overflow && <p className="lab-note bad-t">Não cabe: a API recusa a requisição (ou você precisa cortar algo). Entrada + saída reservada precisam caber na janela.</p>}
      {!overflow && used > win * 0.7 && <p className="lab-note warn-t">Cabe, mas contexto muito cheio tende a piorar a atenção a detalhes no meio ("context rot") e encarece cada chamada.</p>}
      <details>
        <summary className="mono muted" style={{ cursor: 'pointer', fontSize: 12 }}>preços (exemplo, por milhão de tokens)</summary>
        <div style={{ marginTop: 8 }}>
          <Slider label="entrada US$" value={pin} min={0.1} max={20} step={0.1} onChange={setPin} fmt={(x) => x.toFixed(1)} />
          <Slider label="saída US$" value={pout} min={0.5} max={80} step={0.5} onChange={setPout} fmt={(x) => x.toFixed(1)} />
          <Slider label="chamadas/dia" value={calls} min={100} max={50000} step={100} onChange={setCalls} fmt={(x) => fmt(x)} />
          <p className="lab-note muted">Valores ilustrativos. Confira a tabela atual do seu provedor; saída costuma custar várias vezes mais que entrada.</p>
        </div>
      </details>
    </Frame>
  );
}

// ---------- pipeline de treino ----------

const STAGES = [
  {
    id: 'pre', name: 'Pré-treino', data: 'trilhões de tokens de texto e código', obj: 'prever o próximo token',
    out: 'Explique o que é um deadlock.\nExplique o que é um livelock.\nExplique o que é uma condição de corrida.\n\nCapítulo 7: Concorrência — Exercícios',
    note: 'O modelo base só continua texto. Aqui ele "acha" que a pergunta é parte de uma lista de exercícios e continua a lista.',
  },
  {
    id: 'sft', name: 'Ajuste por instrução (SFT)', data: 'dezenas a centenas de milhares de pares instrução → resposta', obj: 'imitar respostas boas',
    out: 'Deadlock é quando duas ou mais threads ficam bloqueadas para sempre, cada uma esperando um recurso que a outra segura. Exemplo: A trava X e espera Y; B trava Y e espera X.',
    note: 'Com exemplos no formato de chat, ele aprende a responder em vez de continuar. Ainda não sabe bem qual resposta é preferível.',
  },
  {
    id: 'pref', name: 'Preferência (RLHF / DPO)', data: 'pares "resposta A melhor que B" julgados por pessoas ou por IA', obj: 'subir a chance das respostas preferidas',
    out: 'Deadlock é um impasse: threads esperando umas pelas outras para sempre.\n\nAs 4 condições (Coffman): exclusão mútua, posse e espera, sem preempção e espera circular. Quebre uma delas, por exemplo adquirindo locks sempre na mesma ordem.\n\nQuer um exemplo em C# com lock?',
    note: 'Ajustado para ser útil, claro e seguro. O tom e o formato vêm muito desta fase.',
  },
  {
    id: 'rl', name: 'RL com recompensas verificáveis', data: 'problemas com resposta checável (testes, matemática)', obj: 'maximizar acertos; aprender a raciocinar antes de responder',
    out: '[raciocínio] O usuário quer o conceito e provavelmente vai implementar algo concorrente; vale citar as condições, um exemplo mínimo e como detectar…\n\nDeadlock: duas threads esperam, cada uma, um lock que a outra segura…',
    note: 'Modelos de raciocínio passam por RL em tarefas verificáveis (ex.: GRPO). Aprendem a gastar tokens pensando antes da resposta final.',
  },
];

export function TrainingLab({ onState }: LabProps) {
  const [i, setI] = useState(0);
  const [visited, setVisited] = useState<number[]>([0]);
  const s = STAGES[i];
  useReport(onState, { stage: s.id, visited: visited.length });
  const go = (n: number) => {
    setI(n);
    setVisited((v) => (v.includes(n) ? v : [...v, n]));
    play('step');
  };
  return (
    <Frame title="Do texto bruto ao assistente" kind="training">
      <div className="flow" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {STAGES.map((x, n) => (
          <button key={x.id} className={`fnode${n === i ? ' on' : visited.includes(n) ? ' done' : ''}`} style={{ flex: '1 1 140px', width: 'auto' }} onClick={() => go(n)}>
            {n + 1}. {x.name}
            <small>{x.obj}</small>
          </button>
        ))}
      </div>
      <div className="grid2">
        <div className="box"><div className="lab-sub">dados</div><p className="lab-note">{s.data}</p></div>
        <div className="box"><div className="lab-sub">objetivo</div><p className="lab-note">{s.obj}</p></div>
      </div>
      <div className="trace">
        <div className="tr user"><div className="tk">prompt</div><p>Explique o que é um deadlock.</p></div>
        <div className="tr final" key={s.id}><div className="tk">saída depois da fase {i + 1}</div><pre>{s.out}</pre></div>
      </div>
      <p className="lab-note">{s.note}</p>
      <div className="row">
        <button className="btn" disabled={i === 0} onClick={() => go(i - 1)}>← fase anterior</button>
        <button className="btn primary" disabled={i === STAGES.length - 1} onClick={() => go(i + 1)}>próxima fase →</button>
      </div>
    </Frame>
  );
}
