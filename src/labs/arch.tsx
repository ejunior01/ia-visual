import { useEffect, useMemo, useRef, useState } from 'react';
import { ARCHS, capacity, dot, paramCount, rng, rope, ropeScore, ropeThetas, route, sinusoidal } from '../ai/arch';
import { play } from '../sound';
import { Frame, Seg, Slider, Stat, useReport, type LabProps } from './kit';

// ---------- posição ----------

const D = 64;
const MAXP = 63;
const QK = (() => {
  const r = rng(11);
  return { q: Array.from({ length: D }, r.normal), k: Array.from({ length: D }, r.normal) };
})();

/** Duas observações com a mesma distância e posições diferentes. */
const sameRel = (obs: { lo: number; rel: number }[]) => obs.some((o, i) => obs.some((p, j) => j !== i && p.rel === o.rel && p.lo !== o.lo && o.rel !== 0));

function PeHeatmap({ a, b }: { a: number; b: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const cw = c.width / D, ch = c.height / (MAXP + 1);
    for (let p = 0; p <= MAXP; p++) {
      const v = sinusoidal(p, D);
      for (let j = 0; j < D; j++) {
        const x = v[j];
        ctx.fillStyle = x >= 0 ? `rgba(61,255,122,${0.08 + x * 0.85})` : `rgba(255,61,90,${0.08 - x * 0.85})`;
        ctx.fillRect(j * cw, p * ch, cw + 0.5, ch + 0.5);
      }
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    for (const p of [a, b]) ctx.strokeRect(1, p * ch, c.width - 2, ch);
  }, [a, b]);
  return <canvas ref={ref} width={384} height={256} className="pe-canvas" role="img" aria-label="Mapa de calor da codificação senoidal: linhas são posições, colunas são dimensões" />;
}

export function PositionLab({ params, onState }: LabProps) {
  const [mode, setMode] = useState<'sin' | 'rope'>((params?.mode as 'sin' | 'rope') ?? 'sin');
  const [a, setA] = useState(10);
  const [b, setB] = useState(13);
  const [m, setM] = useState(8);
  const [n, setN] = useState(3);
  const [pair, setPair] = useState(0);
  const [sinObs, setSinObs] = useState<{ lo: number; rel: number }[]>([]);
  const [ropeObs, setRopeObs] = useState<{ lo: number; rel: number }[]>([]);

  const pd = dot(sinusoidal(a, D), sinusoidal(b, D));
  const score = ropeScore(QK.q, m, QK.k, n);
  useEffect(() => setSinObs((o) => [...o.slice(-30), { lo: Math.min(a, b), rel: Math.abs(a - b) }]), [a, b]);
  useEffect(() => setRopeObs((o) => [...o.slice(-30), { lo: Math.min(m, n), rel: m - n }]), [m, n]);

  useReport(onState, {
    mode, a, b, dist: Math.abs(a - b), dot: Math.round(pd * 1000) / 1000, sinSame: sameRel(sinObs),
    m, n, rel: m - n, score: Math.round(score * 1000) / 1000, ropeSame: sameRel(ropeObs),
  });

  const th = ropeThetas(D)[pair];
  const qr = rope(QK.q, m).slice(2 * pair, 2 * pair + 2);
  const kr = rope(QK.k, n).slice(2 * pair, 2 * pair + 2);
  const R = 70;
  const sc = R / Math.max(Math.hypot(QK.q[2 * pair], QK.q[2 * pair + 1]), Math.hypot(QK.k[2 * pair], QK.k[2 * pair + 1]), 1e-6);

  return (
    <Frame title="Posição: senoidal e RoPE" kind="position">
      <Seg label="Método" value={mode} onChange={setMode} options={[{ v: 'sin', l: 'senoidal (2017)' }, { v: 'rope', l: 'RoPE' }]} />
      {mode === 'sin' ? (
        <>
          <PeHeatmap a={a} b={b} />
          <p className="lab-note muted">Linhas: posições 0 a {MAXP}. Colunas: as {D} dimensões. À esquerda as ondas são rápidas; à direita, lentas.</p>
          <Slider label="posição A" value={a} min={0} max={MAXP} onChange={setA} />
          <Slider label="posição B" value={b} min={0} max={MAXP} onChange={setB} />
          <div className="stats">
            <Stat label="distância |A − B|" value={Math.abs(a - b)} />
            <Stat label="PE(A) · PE(B)" value={pd.toFixed(3)} />
          </div>
          <p className="lab-note">Mova as duas posições mantendo a distância: o produto escalar não muda. Ele depende só de quão longe as posições estão.</p>
        </>
      ) : (
        <>
          <div className="rope-grid">
            <svg viewBox="-90 -90 180 180" className="viz rope-svg" role="img" aria-label={`Par de dimensões ${pair}: query girada por ${m}·θ e key girada por ${n}·θ`}>
              <circle r={R} fill="none" stroke="var(--line-2)" />
              <line x1={0} y1={0} x2={qr[0] * sc} y2={-qr[1] * sc} stroke="var(--green)" strokeWidth={3} />
              <line x1={0} y1={0} x2={kr[0] * sc} y2={-kr[1] * sc} stroke="var(--amber)" strokeWidth={3} />
              <text x={qr[0] * sc * 1.12} y={-qr[1] * sc * 1.12} fontSize={11} fill="var(--green)" textAnchor="middle">q@{m}</text>
              <text x={kr[0] * sc * 1.12} y={-kr[1] * sc * 1.12} fontSize={11} fill="var(--amber)" textAnchor="middle">k@{n}</text>
            </svg>
            <div>
              <Slider label="posição da query (m)" value={m} min={0} max={100} onChange={setM} />
              <Slider label="posição da key (n)" value={n} min={0} max={100} onChange={setN} />
              <Slider label="par de dimensões" value={pair} min={0} max={D / 2 - 1} onChange={setPair} fmt={(v) => `${v} (θ=${ropeThetas(D)[v].toExponential(1)})`} />
              <div className="row tight">
                <button className="btn small" onClick={() => { play('tick'); setM((v) => Math.min(100, v + 10)); setN((v) => Math.min(100, v + 10)); }} disabled={m > 90 || n > 90}>mover as duas +10</button>
                <button className="btn ghost small" onClick={() => { play('tick'); setM((v) => Math.max(0, v - 10)); setN((v) => Math.max(0, v - 10)); }} disabled={m < 10 || n < 10}>mover as duas −10</button>
              </div>
            </div>
          </div>
          <div className="stats">
            <Stat label="m − n" value={m - n} />
            <Stat label="ângulo do par (m − n)·θ" value={`${(((m - n) * th * 180) / Math.PI % 360).toFixed(0)}°`} />
            <Stat label="q·k depois do RoPE (64 dim.)" value={score.toFixed(3)} />
          </div>
          <p className="lab-note">Cada par de dimensões gira por posição × θ. A query e a key giram juntas quando você move as duas: o ângulo entre elas, e o produto escalar, só dependem de m − n.</p>
        </>
      )}
      <p className="lab-note muted">Senoidal: fórmula do paper de 2017 com d = {D}. RoPE: rotação do RoFormer com θ_i = 10000^(−2i/d); query e key são vetores sorteados, exemplo nosso.</p>
    </Frame>
  );
}

// ---------- mistura de especialistas ----------

const MOE_TOKENS = ['O', 'modelo', 'manda', 'cada', 'token', 'para', 'dois', 'especialistas', ':', 'def', 'soma', '(', 'a', ',', 'b', ')'];
const COLORS = ['#3dff7a', '#ffd166', '#5ce1e6', '#ff7896', '#be8cff', '#ff9f43', '#7bed9f', '#70a1ff'];
const CF_STEPS = Array.from({ length: 16 }, (_, i) => 0.25 * (i + 1));

export function MoeLab({ params, onState }: LabProps) {
  const [experts, setExperts] = useState<'4' | '8' | '16'>((params?.experts as '4' | '8' | '16') ?? '8');
  const [k, setK] = useState((params?.k as number) ?? 2);
  const [cf, setCf] = useState(1.25);
  const E = Number(experts);
  const routes = useMemo(() => route(MOE_TOKENS, E, k), [E, k]);
  const cap = capacity(routes.map((r) => r.chosen), E, cf);
  const minCf = CF_STEPS.find((f) => capacity(routes.map((r) => r.chosen), E, f).dropped.length === 0) ?? 4;
  const cfg = { ...ARCHS[2], experts: E, topK: k };
  const p = paramCount(cfg);
  const bil = (x: number) => Math.round(x / 1e8) / 10;

  useReport(onState, { experts: E, k, cf, totalB: bil(p.total), activeB: bil(p.active), dropped: cap.dropped.length, minCf });

  return (
    <Frame title="Mistura de especialistas" kind="moe">
      <div className="row">
        <Seg label="Especialistas por camada" value={experts} onChange={setExperts} options={[{ v: '4', l: '4 especialistas' }, { v: '8', l: '8' }, { v: '16', l: '16' }]} />
      </div>
      <Slider label="por token (k)" value={k} min={1} max={4} onChange={setK} />
      <Slider label="fator de capacidade" value={cf} min={0.25} max={4} step={0.25} onChange={setCf} fmt={(v) => v.toFixed(2)} />
      <div className="tbl-wrap">
        <table className="tbl mono moe-tbl">
          <thead><tr><th>token</th>{Array.from({ length: E }, (_, e) => <th key={e}>E{e + 1}</th>)}</tr></thead>
          <tbody>
            {routes.map((r, t) => (
              <tr key={t} className={cap.dropped.includes(t) ? 'dropped' : ''}>
                <td>{r.token}</td>
                {Array.from({ length: E }, (_, e) => {
                  const ci = r.chosen.indexOf(e);
                  return <td key={e}>{ci >= 0 && <span className="moe-dot" style={{ background: COLORS[e % COLORS.length], opacity: 0.35 + r.gates[ci] * 0.65 }}>{Math.round(r.gates[ci] * 100)}</span>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="moe-load">
        {cap.load.map((l, e) => (
          <div key={e} className="moe-col" title={`E${e + 1}: ${l} de ${cap.cap}`}>
            <span className="moe-fill" style={{ height: `${(l / Math.max(cap.cap, 1)) * 100}%`, background: COLORS[e % COLORS.length] }} />
            <span className="moe-cap mono">{l}/{cap.cap}</span>
          </div>
        ))}
      </div>
      <div className="stats">
        <Stat label="parâmetros no total" value={`${bil(p.total)} B`} />
        <Stat label="ativos por token" value={`${bil(p.active)} B`} />
        <Stat label="tokens descartados" value={cap.dropped.length} tone={cap.dropped.length ? 'bad' : undefined} />
        <Stat label="menor fator sem descarte" value={minCf.toFixed(2)} />
      </div>
      <p className="lab-note muted">
        Contagem com as dimensões do Mixtral (Tabela 1), trocando o número de especialistas e o k. As pontuações do roteador são sorteadas por token, exemplo nosso; num modelo elas
        saem de uma camada linear treinada. Capacidade por especialista = (tokens / especialistas) × fator, como no Switch Transformer; um token sem vaga em nenhum dos seus especialistas é
        descartado nesta camada (na linha, em vermelho).
      </p>
    </Frame>
  );
}
