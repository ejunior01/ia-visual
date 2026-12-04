import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ACTS, ARCHS, attention, kvBytesPerToken, layerNorm, paramCount, rmsNorm, rng, ropeDecay, scaleDemo, sinusoidal, softmax,
} from '../ai/arch';
import { Bars, Check, Seg, Slider, Stat } from '../labs/kit';
import { play } from '../sound';
import './figures.css';

/** Moldura comum das figuras. `ours` marca dados que são exemplo nosso. */
function Fig({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="fig" aria-label={title}>
      <div className="fig-h"><span className="fig-tag">fig</span> {title}</div>
      <div className="fig-body">{children}</div>
      {note && <figcaption>{note}</figcaption>}
    </figure>
  );
}

const fmtInt = (n: number) => Math.round(n).toLocaleString('pt-BR');
const fmtB = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} B` : n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} M` : fmtInt(n));
const fmtBytes = (b: number) => (b >= 1e9 ? `${(b / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} GB` : b >= 1e6 ? `${(b / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${(b / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`);
const n2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '−∞');

/** Cor de uma célula pelo valor (verde positivo, vermelho negativo). */
const heat = (v: number, max = 1) => {
  const a = Math.min(1, Math.abs(v) / max);
  return v >= 0 ? `rgba(61,255,122,${0.08 + a * 0.75})` : `rgba(255,61,90,${0.08 + a * 0.75})`;
};

function Cells({ values, max = 1, label, hl }: { values: number[]; max?: number; label?: ReactNode; hl?: boolean }) {
  return (
    <div className={`cells${hl ? ' hl' : ''}`}>
      {label !== undefined && <span className="cells-l">{label}</span>}
      {values.map((v, i) => <i key={i} style={{ background: heat(v, max) }} title={v.toFixed(3)} />)}
    </div>
  );
}

/** Barras centradas em zero, para vetores com sinal. */
function SignedBars({ values, max, label }: { values: number[]; max: number; label: string }) {
  return (
    <div className="sbars">
      <span className="sbars-l">{label}</span>
      <div className="sbars-g">
        {values.map((v, i) => {
          const h = Math.min(1, Math.abs(v) / max) * 50;
          return (
            <span key={i} className="sbar" title={v.toFixed(3)}>
              <i className={v >= 0 ? 'pos' : 'neg'} style={{ height: `${h}%`, [v >= 0 ? 'bottom' : 'top']: '50%' }} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

const vecFor = (word: string, d: number) => {
  let h = 17;
  for (const ch of word) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  const r = rng(h);
  return Array.from({ length: d }, () => r.normal() * 0.8);
};

// ---------- embeddings ----------

const LOOKUP = [
  { t: 'o', id: 78 }, { t: ' gato', id: 7543 }, { t: ' dormiu', id: 21960 }, { t: ' no', id: 645 }, { t: ' sofá', id: 31207 },
];

export function LookupFig() {
  const [sel, setSel] = useState(1);
  const rows = [...LOOKUP].sort((a, b) => a.id - b.id);
  const d = 16;
  return (
    <Fig
      title="Da frase aos vetores: uma consulta numa tabela"
      note="Os ids e os valores são exemplo nosso (16 dimensões para caber na tela). Os números do GPT-3 vêm da aula do 3Blue1Brown."
    >
      <div className="chips" role="group" aria-label="Tokens da frase">
        {LOOKUP.map((x, i) => (
          <button key={x.id} className={`chip${i === sel ? ' on' : ''}`} onClick={() => { play('tick'); setSel(i); }}>
            <span className="mono">{JSON.stringify(x.t)}</span><small>id {x.id}</small>
          </button>
        ))}
      </div>
      <div className="lookup">
        <div className="lookup-m" aria-label="Matriz de embeddings (algumas linhas)">
          <div className="lookup-dots">⋮ (outras linhas do vocabulário)</div>
          {rows.map((x) => (
            <Cells key={x.id} values={vecFor(x.t, d)} max={1.6} label={<span className="mono">{x.id}</span>} hl={x.id === LOOKUP[sel].id} />
          ))}
          <div className="lookup-dots">⋮</div>
        </div>
        <div className="lookup-arrow" aria-hidden>→</div>
        <div>
          <div className="mini-h">vetor de {JSON.stringify(LOOKUP[sel].t)}</div>
          <Cells values={vecFor(LOOKUP[sel].t, d)} max={1.6} hl />
          <p className="fig-note mono">E[{LOOKUP[sel].id}] ∈ ℝ^{d}</p>
        </div>
      </div>
      <div className="stats">
        <Stat label="tokens no vocabulário (GPT-3)" value="50.257" />
        <Stat label="dimensões do embedding (GPT-3)" value="12.288" />
        <Stat label="pesos só nesta tabela" value="617.558.016" />
      </div>
    </Fig>
  );
}

const UNEMBED: Record<string, { ctx: string; logits: Record<string, number> }> = {
  ceu: { ctx: 'O céu de hoje está', logits: { azul: 3.1, nublado: 2.6, limpo: 2.2, porta: -1.5, janela: -0.8, carta: -2.0 } },
  porta: { ctx: 'Ela girou a chave e abriu a', logits: { azul: -1.8, nublado: -2.2, limpo: -1.6, porta: 3.4, janela: 1.9, carta: 0.7 } },
};

export function UnembedFig() {
  const [c, setC] = useState<'ceu' | 'porta'>('ceu');
  const L = UNEMBED[c].logits;
  const words = Object.keys(L);
  const p = softmax(words.map((w) => L[w]));
  return (
    <Fig title="Da última camada à próxima palavra" note="Frases, palavras candidatas e logits são exemplo nosso; um vocabulário real tem dezenas de milhares de linhas.">
      <Seg label="Contexto" value={c} onChange={setC} options={[{ v: 'ceu', l: UNEMBED.ceu.ctx + '…' }, { v: 'porta', l: UNEMBED.porta.ctx + '…' }]} />
      <div className="flow mono">
        <span className="flow-b">h (último token)<Cells values={vecFor(c, 12)} max={1.6} /></span>
        <span className="flow-op">× W<sub>U</sub>ᵀ →</span>
        <span className="flow-b">logits<span className="logits">{words.map((w) => <span key={w}>{w} <b>{L[w].toFixed(1)}</b></span>)}</span></span>
        <span className="flow-op">softmax →</span>
      </div>
      <Bars items={words.map((w, i) => ({ label: w, v: p[i], top: p[i] === Math.max(...p) }))} max={1} />
    </Fig>
  );
}

// ---------- posição ----------

const SENT_A = ['o', 'cão', 'mordeu', 'o', 'homem'];
const SENT_B = ['o', 'homem', 'mordeu', 'o', 'cão'];

function selfAttnOut(words: string[], withPos: boolean) {
  const d = 8;
  const X = words.map((w, i) => {
    const e = vecFor(w, d);
    return withPos ? e.map((x, j) => x + sinusoidal(i, d)[j]) : e;
  });
  return attention(X, X, X, false).out;
}

export function PermuteFig() {
  const [pos, setPos] = useState(false);
  const [w, setW] = useState('cão');
  const outA = selfAttnOut(SENT_A, pos);
  const outB = selfAttnOut(SENT_B, pos);
  const a = outA[SENT_A.indexOf(w)];
  const b = outB[SENT_B.indexOf(w)];
  const diff = Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
  return (
    <Fig
      title="Sem posição, a ordem some"
      note="Uma camada de auto-atenção sem máscara (como num encoder), com Q = K = V = embeddings para simplificar; embeddings de 8 dimensões, exemplo nosso. A posição somada é a senoidal do paper original."
    >
      <div className="row tight">
        <Seg label="Palavra" value={w} onChange={setW} options={['cão', 'homem', 'mordeu']} />
        <Check label="somar a codificação de posição" checked={pos} onChange={setPos} />
      </div>
      <div className="permute">
        <div><div className="mini-h">“{SENT_A.join(' ')}”</div><Cells values={a} max={1.6} label={w} /></div>
        <div><div className="mini-h">“{SENT_B.join(' ')}”</div><Cells values={b} max={1.6} label={w} /></div>
      </div>
      <p className={`fig-note ${diff < 1e-9 ? 'warn-t' : 'ok-t'}`}>
        {diff < 1e-9
          ? `Saída de "${w}" idêntica nas duas frases (diferença 0): para a atenção, as frases são o mesmo saco de palavras.`
          : `Saídas diferentes (distância ${diff.toFixed(2)}): agora a camada sabe onde cada palavra está.`}
      </p>
    </Fig>
  );
}

export function RopeDecayFig() {
  const W = 520, H = 180;
  const ds = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
  const xs = (k: number) => 40 + (Math.log2(k + 1) / Math.log2(4097)) * (W - 60);
  const ys = (v: number) => 16 + (1 - v) * (H - 44);
  const pts = Array.from({ length: 200 }, (_, i) => Math.round(Math.pow(4097, i / 199)) - 1);
  const path = pts.map((k, i) => `${i ? 'L' : 'M'}${xs(k).toFixed(1)},${ys(ropeDecay(k)).toFixed(1)}`).join(' ');
  return (
    <Fig
      title="RoPE: o limite do produto escalar cai com a distância"
      note="Conta nossa da quantidade que o RoFormer usa na seção 3.4.3 (média de |S_j|), com d = 128 e base 10000, normalizada para 1 na distância 0. Eixo x em escala logarítmica."
    >
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva de decaimento com a distância relativa">
        <line className="grid" x1={40} x2={W - 20} y1={ys(0)} y2={ys(0)} />
        <line className="grid" x1={40} x2={40} y1={ys(1)} y2={ys(0)} />
        <path d={path} fill="none" stroke="var(--green)" strokeWidth={2} />
        {ds.filter((k) => [0, 8, 64, 512, 4096].includes(k)).map((k) => (
          <g key={k}>
            <line className="grid" x1={xs(k)} x2={xs(k)} y1={ys(0)} y2={ys(0) + 4} />
            <text x={xs(k)} y={H - 8} fontSize={11} textAnchor="middle" fill="var(--dim)">{k}</text>
          </g>
        ))}
        <text x={36} y={ys(1) + 4} fontSize={11} textAnchor="end" fill="var(--dim)">1</text>
        <text x={36} y={ys(0) + 4} fontSize={11} textAnchor="end" fill="var(--dim)">0</text>
        <text x={W - 20} y={H - 22} fontSize={11} textAnchor="end" fill="var(--dim)">distância m − n</text>
      </svg>
    </Fig>
  );
}

// ---------- atenção ----------

const AT_TOK = ['o', 'gato', 'dormiu'];
const AT_Q = [[1, 0], [0.5, 1], [1, 1]];
const AT_K = [[1, 0.2], [0.3, 1], [0.8, 0.6]];
const AT_V = [[1, 0], [0, 1], [0.5, 0.5]];
const STAGES = [
  { l: '1 · Q, K, V', t: 'Cada token já virou três vetores: query, key e value (aqui com d_k = 2). Num modelo, eles saem de multiplicar o vetor do token por três matrizes aprendidas.' },
  { l: '2 · Q·Kᵀ', t: 'Produto escalar de cada query com cada key: linha i, coluna j diz quanto o token i "combina" com o token j.' },
  { l: '3 · ÷ √d_k', t: 'Divide tudo por √d_k (aqui √2 ≈ 1,41) para os valores não crescerem com a dimensão.' },
  { l: '4 · máscara', t: 'Com máscara causal, quem está à direita da diagonal (o futuro) vira −∞ antes da softmax.' },
  { l: '5 · softmax', t: 'Cada linha vira uma distribuição: pesos positivos que somam 1. É a "atenção" de cada token.' },
  { l: '6 · × V', t: 'A saída de cada token é a média dos values, ponderada pelos pesos da sua linha.' },
];

function Matrix({ m, rows, cols, sel, onSel, fmt = n2, max = 2 }: { m: number[][]; rows: string[]; cols: string[]; sel?: number; onSel?: (i: number) => void; fmt?: (x: number) => string; max?: number }) {
  return (
    <table className="mtx mono">
      <thead><tr><th />{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {m.map((r, i) => (
          <tr key={i} className={i === sel ? 'sel' : ''} onClick={onSel ? () => onSel(i) : undefined}>
            <th>{rows[i]}</th>
            {r.map((x, j) => <td key={j} style={{ background: Number.isFinite(x) ? heat(x, max) : 'rgba(255,61,90,0.25)' }}>{fmt(x)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AttnMathFig() {
  const [st, setSt] = useState(0);
  const [causal, setCausal] = useState(true);
  const [row, setRow] = useState(2);
  const a = attention(AT_Q, AT_K, AT_V, causal);
  const show = (): ReactNode => {
    switch (st) {
      case 0:
        return (
          <div className="mtx-row">
            <div><div className="mini-h">Q</div><Matrix m={AT_Q} rows={AT_TOK} cols={['q1', 'q2']} sel={row} onSel={setRow} /></div>
            <div><div className="mini-h">K</div><Matrix m={AT_K} rows={AT_TOK} cols={['k1', 'k2']} /></div>
            <div><div className="mini-h">V</div><Matrix m={AT_V} rows={AT_TOK} cols={['v1', 'v2']} /></div>
          </div>
        );
      case 1: return <Matrix m={a.scores} rows={AT_TOK} cols={AT_TOK} sel={row} onSel={setRow} />;
      case 2: return <Matrix m={a.scaled} rows={AT_TOK} cols={AT_TOK} sel={row} onSel={setRow} />;
      case 3: return <Matrix m={a.masked} rows={AT_TOK} cols={AT_TOK} sel={row} onSel={setRow} />;
      case 4: return <Matrix m={a.weights} rows={AT_TOK} cols={AT_TOK} sel={row} onSel={setRow} max={1} />;
      default: return <Matrix m={a.out} rows={AT_TOK} cols={['saída 1', 'saída 2']} sel={row} onSel={setRow} max={1} />;
    }
  };
  const w = a.weights[row];
  return (
    <Fig title="Atenção na mão: três tokens, seis etapas" note="Os números de Q, K e V são exemplo nosso; as etapas seguem a equação (1) do paper Attention Is All You Need. Clique numa linha para acompanhar um token.">
      <div className="row tight">
        <Seg label="Etapa" value={String(st)} onChange={(v) => setSt(Number(v))} options={STAGES.map((s, i) => ({ v: String(i), l: s.l }))} />
      </div>
      <Check label="máscara causal" checked={causal} onChange={setCausal} />
      <p className="fig-note">{STAGES[st].t}</p>
      {show()}
      {st >= 4 && (
        <p className="fig-note mono">
          "{AT_TOK[row]}" = {w.map((x, j) => `${x.toFixed(2)}·v(${AT_TOK[j]})`).join(' + ')}
        </p>
      )}
      <div className="row tight">
        <button className="btn ghost small" disabled={st === 0} onClick={() => setSt(st - 1)}>← etapa</button>
        <button className="btn small" disabled={st === STAGES.length - 1} onClick={() => setSt(st + 1)}>etapa →</button>
      </div>
    </Fig>
  );
}

const SCALE_DS = [4, 16, 64, 256, 1024];

export function ScaleFig() {
  const [i, setI] = useState(2);
  const d = SCALE_DS[i];
  const s = useMemo(() => scaleDemo(d), [d]);
  return (
    <Fig
      title="Por que dividir por √d_k"
      note="Uma query e 8 keys com componentes sorteados de uma normal com média 0 e variância 1, a hipótese da nota de rodapé do paper. Sorteio fixo, nosso."
    >
      <Slider label="d_k" value={i} min={0} max={SCALE_DS.length - 1} onChange={setI} fmt={(v) => String(SCALE_DS[v])} />
      <div className="grid2">
        <div className="box">
          <div className="mini-h">softmax(q·k), sem escala</div>
          <Bars items={s.plain.map((v, j) => ({ label: `k${j + 1}`, v, top: v === s.maxPlain }))} max={1} />
        </div>
        <div className="box">
          <div className="mini-h">softmax(q·k / √d_k)</div>
          <Bars items={s.scaled.map((v, j) => ({ label: `k${j + 1}`, v, top: v === s.maxScaled }))} max={1} />
        </div>
      </div>
      <div className="stats">
        <Stat label="desvio dos produtos q·k" value={s.sd.toFixed(1)} />
        <Stat label="√d_k" value={Math.sqrt(d).toFixed(1)} />
        <Stat label="maior peso sem escala" value={`${(s.maxPlain * 100).toFixed(0)}%`} tone={s.maxPlain > 0.95 ? 'warn' : undefined} />
        <Stat label="maior peso com escala" value={`${(s.maxScaled * 100).toFixed(0)}%`} />
      </div>
    </Fig>
  );
}

export function QuadraticFig() {
  const [n, setN] = useState(12);
  const cell = Math.max(4, Math.floor(260 / n));
  const size = cell * n;
  const pairs = (k: number) => (k * (k + 1)) / 2;
  return (
    <Fig title="Cada token olha todos os anteriores" note="Com máscara causal, n tokens fazem n(n+1)/2 comparações por cabeça e por camada. Conta nossa.">
      <Slider label="tokens (n)" value={n} min={2} max={48} onChange={setN} />
      <div className="quad">
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`Matriz de atenção ${n} por ${n}`}>
          {Array.from({ length: n }, (_, i) => Array.from({ length: i + 1 }, (_, j) => (
            <rect key={`${i}-${j}`} x={j * cell} y={i * cell} width={cell - 1} height={cell - 1} fill="rgba(61,255,122,0.55)" />
          )))}
        </svg>
        <table className="tbl mono">
          <thead><tr><th>tokens</th><th>comparações</th></tr></thead>
          <tbody>
            {[n, 8192, 131072, 1000000].map((k) => <tr key={k} className={k === n ? 'sel' : ''}><td>{fmtInt(k)}</td><td>{fmtInt(pairs(k))}</td></tr>)}
          </tbody>
        </table>
      </div>
    </Fig>
  );
}

// ---------- bloco ----------

export function PrePostFig() {
  const [m, setM] = useState<'post' | 'pre'>('post');
  const W = 340, H = 250;
  const box = (x: number, y: number, w: number, label: string, cls = '') => (
    <g className={`pp-box ${cls}`}>
      <rect x={x} y={y} width={w} height={30} rx={4} />
      <text x={x + w / 2} y={y + 20} textAnchor="middle">{label}</text>
    </g>
  );
  const main = m === 'post' ? 'M110,235 L110,70 L110,20' : 'M110,235 L110,20';
  const branch = m === 'post' ? 'M110,200 L230,200 L230,120 L110,120' : 'M110,200 L230,200 L230,170 L230,120 L110,120';
  return (
    <Fig title="Onde fica a normalização" note="Diagrama nosso de uma subcamada (atenção ou FFN), a partir das descrições do paper de 2017 e do paper sobre Pre-LN.">
      <Seg label="Variante" value={m} onChange={setM} options={[{ v: 'post', l: 'Post-LN (2017)' }, { v: 'pre', l: 'Pre-LN (Llama e outros)' }]} />
      <svg className="viz pp" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={m === 'post' ? 'Post-LN: a normalização fica no caminho principal, depois da soma' : 'Pre-LN: a normalização fica no ramo, antes da subcamada'}>
        <path d={main} className="pp-res" />
        <path d={branch} className="pp-branch" />
        <circle cx={110} cy={120} r={11} className="pp-plus" />
        <text x={110} y={125} textAnchor="middle" className="pp-plus-t">+</text>
        {m === 'post' ? (
          <>
            {box(185, 145, 90, 'subcamada')}
            {box(65, 55, 90, 'LayerNorm', 'ln')}
          </>
        ) : (
          <>
            {box(185, 160, 90, 'Norm', 'ln')}
            {box(185, 128, 90, 'subcamada')}
          </>
        )}
        <text x={110} y={14} textAnchor="middle" className="pp-l">saída</text>
        <text x={100} y={248} textAnchor="end" className="pp-l">x</text>
        <text x={28} y={180} className="pp-l">resíduo</text>
        <circle r={4} className="pp-dot"><animateMotion dur="2.4s" repeatCount="indefinite" path={main} /></circle>
        <circle r={4} className="pp-dot b"><animateMotion dur="2.4s" repeatCount="indefinite" path={branch} /></circle>
      </svg>
      <p className="fig-note">
        {m === 'post'
          ? 'Post-LN: saída = LayerNorm(x + Subcamada(x)). A normalização fica no caminho principal, entre um bloco e outro.'
          : 'Pre-LN: saída = x + Subcamada(Norm(x)). O caminho do resíduo vai da entrada à saída sem passar por normalização.'}
      </p>
    </Fig>
  );
}

const NORM_BASE = [2, -1, 0.5, 3, -2, 1, 0, 1.5];

export function NormFig() {
  const [x, setX] = useState(NORM_BASE);
  const [last, setLast] = useState('');
  const ln = layerNorm(x);
  const rn = rmsNorm(x);
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const rms = Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
  const act = (f: (v: number[]) => number[], l: string) => () => { play('tick'); setX(f(x)); setLast(l); };
  const mx = Math.max(...x.map(Math.abs), 1);
  return (
    <Fig title="LayerNorm e RMSNorm lado a lado" note="Vetor de 8 posições, exemplo nosso, sem os ganhos aprendidos (γ = 1, β = 0).">
      <div className="row tight">
        <button className="btn small" onClick={act((v) => v.map((t) => t + 3), 'somou 3')}>somar 3 a tudo</button>
        <button className="btn small" onClick={act((v) => v.map((t) => t * 4), 'multiplicou por 4')}>multiplicar por 4</button>
        <button className="btn ghost small" onClick={() => { setX(NORM_BASE); setLast(''); }}>restaurar</button>
      </div>
      <SignedBars values={x} max={mx} label={`entrada · média ${mean.toFixed(2)} · RMS ${rms.toFixed(2)}`} />
      <SignedBars values={ln} max={2.5} label="LayerNorm: (x − média) / desvio" />
      <SignedBars values={rn} max={2.5} label="RMSNorm: x / RMS(x)" />
      {last && <p className="fig-note">Você {last}. {last.startsWith('somou') ? 'A LayerNorm não mudou (ela tira a média); a RMSNorm mudou: ela não recentra.' : 'Nenhuma das duas mudou: as duas são invariantes a reescala.'}</p>}
    </Fig>
  );
}

export function ActivationsFig() {
  const [x, setX] = useState(-1);
  const [on, setOn] = useState({ relu: true, gelu: true, swish: true });
  const W = 420, H = 200;
  const px = (v: number) => 30 + ((v + 4) / 8) * (W - 50);
  const py = (v: number) => H - 24 - ((v + 1) / 5) * (H - 40);
  const curve = (f: (v: number) => number) => Array.from({ length: 161 }, (_, i) => -4 + i * 0.05).map((v, i) => `${i ? 'L' : 'M'}${px(v).toFixed(1)},${py(f(v)).toFixed(1)}`).join(' ');
  const colors = { relu: 'var(--amber)', gelu: 'var(--green)', swish: 'var(--cyan)' };
  const names = { relu: 'ReLU (2017)', gelu: 'GELU: x·Φ(x)', swish: 'Swish/SiLU: x·σ(x)' };
  return (
    <Fig title="Três ativações da rede feed-forward" note="Curvas calculadas pelas definições dos papers do GELU e do GLU Variants (Swish com β = 1).">
      <div className="row tight">
        {(Object.keys(on) as (keyof typeof on)[]).map((k) => (
          <Check key={k} label={<span style={{ color: colors[k] }}>{names[k]}</span>} checked={on[k]} onChange={(v) => setOn({ ...on, [k]: v })} />
        ))}
      </div>
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfico das funções de ativação">
        <line className="grid" x1={px(-4)} x2={px(4)} y1={py(0)} y2={py(0)} />
        <line className="grid" x1={px(0)} x2={px(0)} y1={py(-1)} y2={py(4)} />
        <line x1={px(x)} x2={px(x)} y1={py(-1)} y2={py(4)} stroke="var(--dim)" strokeDasharray="3 3" />
        {(Object.keys(on) as (keyof typeof on)[]).filter((k) => on[k]).map((k) => <path key={k} d={curve(ACTS[k])} fill="none" stroke={colors[k]} strokeWidth={2} />)}
        {[-4, -2, 0, 2, 4].map((v) => <text key={v} x={px(v)} y={H - 6} fontSize={11} textAnchor="middle" fill="var(--dim)">{v}</text>)}
      </svg>
      <Slider label="x" value={x} min={-4} max={4} step={0.1} onChange={setX} fmt={(v) => v.toFixed(1)} />
      <p className="fig-note mono">ReLU {ACTS.relu(x).toFixed(3)} · GELU {ACTS.gelu(x).toFixed(3)} · Swish {ACTS.swish(x).toFixed(3)}</p>
    </Fig>
  );
}

export function ParamsFig() {
  const [i, setI] = useState(1);
  const c = ARCHS[i];
  const p = paramCount(c);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (c.experts === 1) return;
    const t = setInterval(() => setTick((v) => v + 1), 1100);
    return () => clearInterval(t);
  }, [c.experts]);
  const first = tick % c.experts;
  const lit = c.experts > 1 ? [first, (first + 1 + ((tick * 5) % (c.experts - 1))) % c.experts] : [0];
  return (
    <Fig
      title="Onde moram os parâmetros"
      note={<>Números de {c.src}. Conta nossa: Wq, Wk, Wv, Wo e as matrizes da FFN de cada camada, mais a tabela de embeddings e a matriz de saída (contadas separadas); sem vieses e sem os pesos das normalizações.</>}
    >
      <Seg label="Modelo" value={String(i)} onChange={(v) => setI(Number(v))} options={ARCHS.map((a, j) => ({ v: String(j), l: a.name.split(',')[0] }))} />
      <table className="tbl mono">
        <tbody>
          <tr><td>dimensão do modelo · camadas</td><td>{c.dim} · {c.layers}</td></tr>
          <tr><td>cabeças de query · de K/V · dim. por cabeça</td><td>{c.heads} · {c.kvHeads} · {c.headDim}</td></tr>
          <tr><td>camada interna da FFN</td><td>{c.hidden} ({c.gated ? '3 matrizes, SwiGLU' : '2 matrizes, ReLU'}){c.experts > 1 ? ` × ${c.experts} especialistas, ${c.topK} por token` : ''}</td></tr>
        </tbody>
      </table>
      <div className="mini-h">uma camada</div>
      <div className="pbar">
        <span className="pbar-a" style={{ flex: p.attn }} title="atenção">atenção {fmtB(p.attn)}</span>
        {Array.from({ length: c.experts }, (_, e) => (
          <span key={e} className={`pbar-f${c.experts > 1 && !lit.includes(e) ? ' idle' : ''}`} style={{ flex: p.expert }} title={c.experts > 1 ? `especialista ${e + 1}` : 'FFN'}>
            {c.experts === 1 ? `FFN ${fmtB(p.expert)}` : `E${e + 1}`}
          </span>
        ))}
      </div>
      <div className="stats">
        <Stat label="parâmetros no total" value={fmtB(p.total)} />
        {c.experts > 1 && <Stat label="ativos por token" value={fmtB(p.active)} />}
        <Stat label="FFN na camada" value={`${Math.round(p.ffnShare * 100)}%`} />
        <Stat label="embeddings (entrada)" value={fmtB(p.embed)} />
      </div>
    </Fig>
  );
}

// ---------- inferência ----------

const KV_PRESETS = [
  { l: 'OPT-13B', layers: 40, width: 5120, src: 'paper do vLLM: 2 × 5120 × 40 × 2 bytes' },
  { l: 'Mistral 7B (GQA)', layers: 32, width: 8 * 128, src: 'Tabela 1 do Mistral 7B: 8 cabeças de K/V × 128' },
  { l: 'Mistral 7B sem GQA (hipotético)', layers: 32, width: 32 * 128, src: 'conta nossa: 32 cabeças de K/V × 128' },
];
const KV_TOK = [512, 2048, 8192, 32768, 131072];

export function KvCalcFig() {
  const [pi, setPi] = useState(0);
  const [ti, setTi] = useState(1);
  const [reqs, setReqs] = useState(8);
  const [bytes, setBytes] = useState<'2' | '1'>('2');
  const P = KV_PRESETS[pi];
  const perTok = kvBytesPerToken(P.layers, 1, P.width, Number(bytes));
  const perReq = perTok * KV_TOK[ti];
  const total = perReq * reqs;
  return (
    <Fig title="Quanto ocupa o cache KV" note={<>Por token: 2 (K e V) × camadas × largura de K/V por camada × bytes por número. Fonte da configuração: {P.src}.</>}>
      <Seg label="Modelo" value={String(pi)} onChange={(v) => setPi(Number(v))} options={KV_PRESETS.map((p, i) => ({ v: String(i), l: p.l }))} />
      <Slider label="tokens por pedido" value={ti} min={0} max={KV_TOK.length - 1} onChange={setTi} fmt={(v) => fmtInt(KV_TOK[v])} />
      <Slider label="pedidos ao mesmo tempo" value={reqs} min={1} max={64} onChange={setReqs} />
      <Seg label="Precisão" value={bytes} onChange={setBytes} options={[{ v: '2', l: '16 bits' }, { v: '1', l: '8 bits' }]} />
      <div className="stats">
        <Stat label="por token" value={fmtBytes(perTok)} />
        <Stat label="por pedido" value={fmtBytes(perReq)} />
        <Stat label="total no lote" value={fmtBytes(total)} tone={total > 40e9 ? 'bad' : total > 12e9 ? 'warn' : undefined} />
      </div>
      <div className="kvbar" title="fração de uma GPU de 40 GB">
        <i style={{ width: `${Math.min(100, (total / 40e9) * 100)}%` }} />
        <span>{total > 40e9 ? 'não cabe numa GPU de 40 GB' : `${((total / 40e9) * 100).toFixed(0)}% de uma GPU de 40 GB`}</span>
      </div>
    </Fig>
  );
}

export function GqaFig() {
  const [kv, setKv] = useState<'8' | '4' | '2' | '1'>('2');
  const k = Number(kv);
  const W = 440, H = 150;
  const qx = (i: number) => 30 + i * ((W - 60) / 7);
  const kx = (j: number) => (k === 1 ? W / 2 : 30 + j * ((W - 60) / (k - 1)));
  const name = k === 8 ? 'multi-head (MHA)' : k === 1 ? 'multi-query (MQA)' : `grouped-query (GQA), grupos de ${8 / k}`;
  return (
    <Fig title="Cabeças de query dividindo K e V" note="Oito cabeças de query, exemplo nosso. O Mistral 7B usa 32 de query e 8 de K/V (Tabela 1): grupos de 4.">
      <Seg label="Cabeças de K/V" value={kv} onChange={setKv} options={[{ v: '8', l: '8 (MHA)' }, { v: '4', l: '4' }, { v: '2', l: '2' }, { v: '1', l: '1 (MQA)' }]} />
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name}: 8 cabeças de query e ${k} de key/value`}>
        {Array.from({ length: 8 }, (_, i) => {
          const j = Math.floor(i / (8 / k));
          return <line key={i} x1={qx(i)} y1={34} x2={kx(j)} y2={110} stroke="var(--line-2)" strokeWidth={1.5} />;
        })}
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}><rect x={qx(i) - 14} y={14} width={28} height={22} rx={3} fill="rgba(61,255,122,0.25)" stroke="var(--green)" /><text x={qx(i)} y={29} fontSize={11} textAnchor="middle" fill="var(--bright)">Q{i + 1}</text></g>
        ))}
        {Array.from({ length: k }, (_, j) => (
          <g key={j}><rect x={kx(j) - 20} y={108} width={40} height={22} rx={3} fill="rgba(255,209,102,0.2)" stroke="var(--amber)" /><text x={kx(j)} y={123} fontSize={11} textAnchor="middle" fill="var(--bright)">KV{j + 1}</text></g>
        ))}
      </svg>
      <p className="fig-note"><b>{name}</b>: o cache guarda {k} par{k > 1 ? 'es' : ''} de K/V por camada em vez de 8, ou seja, {(k / 8 * 100).toFixed(0)}% do tamanho do multi-head.</p>
    </Fig>
  );
}

export function WindowFig() {
  const [w, setW] = useState(4);
  const [layers, setLayers] = useState(3);
  const n = 20;
  const last = n - 1;
  return (
    <Fig title="Janela deslizante: o alcance cresce com as camadas" note="Exemplo nosso com 20 posições. No Mistral 7B a janela é de 4096 tokens (Tabela 1).">
      <Slider label="janela (W)" value={w} min={2} max={8} onChange={setW} />
      <Slider label="camadas" value={layers} min={1} max={4} onChange={setLayers} />
      <div className="win">
        {Array.from({ length: layers }, (_, l) => {
          const reach = (l + 1) * w;
          return (
            <div key={l} className="win-row">
              <span className="win-l mono">camada {l + 1}</span>
              {Array.from({ length: n }, (_, p) => (
                <i key={p} className={p === last ? 'me' : last - p <= reach ? 'on' : ''} />
              ))}
            </div>
          );
        })}
      </div>
      <p className="fig-note">Na primeira camada, o último token (posição i) olha as posições de i − {w} até i. Depois de {layers} camada{layers > 1 ? 's' : ''}, a informação pode ter vindo de até {layers * w} posições atrás, passando de camada em camada.</p>
      <div className="mini-h">buffer rotativo do cache (W = {w})</div>
      <div className="ring mono">
        {Array.from({ length: w }, (_, s) => {
          const pos = last - ((last - s) % w + w) % w;
          return <span key={s}>slot {s}: pos {pos}</span>;
        })}
      </div>
    </Fig>
  );
}
