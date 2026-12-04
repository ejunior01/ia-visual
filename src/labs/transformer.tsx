import { useMemo, useState, type ReactNode } from 'react';
import { analogy, ATT_TOKENS, cosine, DIMS, HEADS, headWeights, nearest, pca2, WORDS } from '../ai/vectors';
import { fmt, fmtBig } from '../ai/text';
import { kvCacheGB } from '../ai/train';
import { play } from '../sound';
import { Bars, Check, Frame, Seg, Slider, Stat, useReport, type LabProps } from './kit';

// ---------- embeddings ----------

const NAMES = Object.keys(WORDS);
const GROUP = (w: string) => {
  const v = WORDS[w];
  const i = v.indexOf(Math.max(...v.slice(0, 5).map((x, j) => (j === 1 ? Math.abs(x) * 0.5 : x))));
  return ['#3dff7a', '#ffd166', '#5ce1e6', '#ff7896', '#be8cff', '#3dff7a'][Math.max(0, i)];
};

export function EmbeddingsLab({ onState }: LabProps) {
  const proj = useMemo(() => pca2(NAMES.map((n) => WORDS[n])), []);
  const [pair, setPair] = useState<[string, string]>(['gato', 'cachorro']);
  const [a, setA] = useState('rei');
  const [b, setB] = useState('homem');
  const [c, setC] = useState('menino');
  const res = analogy(a, b, c);
  const sim = cosine(WORDS[pair[0]], WORDS[pair[1]]);
  useReport(onState, { pair, sim: Math.round(sim * 100) / 100, analogy: res[0].word, a, b, c });

  const xs = proj.points.map((p) => p[0]);
  const ys = proj.points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const W = 520;
  const H = 300;
  const px = (x: number) => 40 + ((x - x0) / (x1 - x0 || 1)) * (W - 80);
  const py = (y: number) => 24 + ((y - y0) / (y1 - y0 || 1)) * (H - 48);
  const pick = (w: string) => {
    play('tick');
    setPair(([p0, p1]) => (p0 === w ? [p0, p1] : [p1, w]));
  };

  return (
    <Frame title="Embeddings: significado como geometria" kind="embeddings">
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Palavras projetadas em 2D">
        <line className="grid" x1={0} x2={W} y1={H / 2} y2={H / 2} />
        <line className="grid" x1={W / 2} x2={W / 2} y1={0} y2={H} />
        <line x1={px(proj.points[NAMES.indexOf(pair[0])][0])} y1={py(proj.points[NAMES.indexOf(pair[0])][1])} x2={px(proj.points[NAMES.indexOf(pair[1])][0])} y2={py(proj.points[NAMES.indexOf(pair[1])][1])} stroke="var(--amber)" strokeDasharray="4 3" />
        {NAMES.map((n, i) => {
          const on = pair.includes(n);
          return (
            <g key={n} transform={`translate(${px(proj.points[i][0])},${py(proj.points[i][1])})`} onClick={() => pick(n)} style={{ cursor: 'pointer' }}>
              <circle r={on ? 7 : 5} fill={GROUP(n)} opacity={on ? 1 : 0.8} style={{ filter: on ? 'drop-shadow(0 0 6px #3dff7a)' : undefined }} />
              <text x={9} y={4} fontSize={12} fill={on ? 'var(--bright)' : 'var(--ink-2)'}>{n}</text>
            </g>
          );
        })}
      </svg>
      <p className="lab-note muted">Projeção 2D (PCA) de vetores com {DIMS.length} dimensões; a projeção preserva {fmt(proj.explained * 100)}% da variação. Clique em duas palavras.</p>
      <div className="grid2">
        <div className="box">
          <div className="lab-sub">similaridade de cosseno</div>
          <p className="lab-note"><b>{pair[0]}</b> ↔ <b>{pair[1]}</b>: <span className={sim > 0.8 ? 'ok-t' : sim < 0.2 ? 'bad-t' : 'warn-t'}>{fmt(sim, 3)}</span></p>
          <p className="lab-note muted">1 = mesma direção, 0 = sem relação.</p>
          <div className="lab-sub" style={{ marginTop: 8 }}>vizinhos de {pair[1]}</div>
          <Bars items={nearest(WORDS[pair[1]], [pair[1]], 4).map((r) => ({ label: r.word, v: Math.max(0, r.sim) }))} max={1} fmtV={(v) => v.toFixed(2)} />
        </div>
        <div className="box">
          <div className="lab-sub">aritmética de vetores</div>
          <div className="row tight mono" style={{ fontSize: 13 }}>
            <select className="field" value={a} onChange={(e) => setA(e.target.value)} aria-label="a">{NAMES.map((n) => <option key={n}>{n}</option>)}</select>−
            <select className="field" value={b} onChange={(e) => setB(e.target.value)} aria-label="b">{NAMES.map((n) => <option key={n}>{n}</option>)}</select>+
            <select className="field" value={c} onChange={(e) => setC(e.target.value)} aria-label="c">{NAMES.map((n) => <option key={n}>{n}</option>)}</select>
          </div>
          <p className="lab-note" style={{ marginTop: 8 }}>≈ <b className="ok-t">{res[0].word}</b> <span className="muted">({fmt(res[0].sim, 2)})</span>, depois {res.slice(1).map((r) => r.word).join(', ')}</p>
        </div>
      </div>
      <details>
        <summary className="mono muted" style={{ cursor: 'pointer', fontSize: 12 }}>ver os vetores</summary>
        <div className="tbl-wrap">
          <table className="tbl mono">
            <thead><tr><th>palavra</th>{DIMS.map((d) => <th key={d}>{d}</th>)}</tr></thead>
            <tbody>{[pair[0], pair[1]].map((w) => <tr key={w}><td>{w}</td>{WORDS[w].map((x, i) => <td key={i}>{x.toFixed(2)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </Frame>
  );
}

// ---------- atenção ----------

export function AttentionLab({ onState }: LabProps) {
  const [head, setHead] = useState(HEADS[1].id);
  const [causal, setCausal] = useState(true);
  const [sel, setSel] = useState(ATT_TOKENS.indexOf('ele'));
  const W = headWeights(head, causal);
  const row = W[sel];
  const best = row.indexOf(Math.max(...row));
  useReport(onState, { head, causal, selectedToken: ATT_TOKENS[sel], topTarget: ATT_TOKENS[best] });
  const n = ATT_TOKENS.length;
  const h = HEADS.find((x) => x.id === head)!;

  return (
    <Frame title="Mapa de atenção" kind="attention">
      <div className="row">
        <Seg value={head} options={HEADS.map((x) => ({ v: x.id, l: x.name }))} onChange={setHead} label="Cabeça" />
        <Check label="máscara causal" checked={causal} onChange={setCausal} />
      </div>
      <p className="lab-note">{h.about}</p>
      <div className="toks">
        {ATT_TOKENS.map((t, j) => (
          <button
            key={j}
            className="tok"
            onClick={() => { setSel(j); play('tick'); }}
            style={{
              cursor: 'pointer',
              border: j === sel ? '1px solid var(--green)' : '1px solid transparent',
              background: `rgba(61,255,122,${0.05 + row[j] * 0.9})`,
              color: row[j] > 0.45 ? 'var(--void)' : 'var(--bright)',
              font: 'inherit',
            }}
            aria-pressed={j === sel}
          >
            {t}
          </button>
        ))}
      </div>
      <p className="lab-note">
        Quando o modelo processa <b>"{ATT_TOKENS[sel]}"</b>, este cabeçote olha mais para <b className="ok-t">"{ATT_TOKENS[best]}"</b> ({fmt(row[best] * 100)}%).
      </p>
      <div className="heat" style={{ gridTemplateColumns: `72px repeat(${n}, minmax(0, 1fr))` }} role="table" aria-label="Pesos de atenção">
        <span />
        {ATT_TOKENS.map((t, j) => <span key={j} className="hh">{t}</span>)}
        {W.map((r, i) => (
          <FragmentRow key={i} label={ATT_TOKENS[i]} on={i === sel} onPick={() => { setSel(i); play('tick'); }}>
            {r.map((w, j) => (
              <span
                key={j}
                className="hc"
                title={`${ATT_TOKENS[i]} → ${ATT_TOKENS[j]}: ${(w * 100).toFixed(1)}%`}
                style={{ background: causal && j > i ? 'rgba(255,61,90,0.08)' : `rgba(61,255,122,${0.04 + w * 0.96})`, outline: i === sel ? '1px solid rgba(61,255,122,.5)' : undefined }}
                onClick={() => { setSel(i); play('tick'); }}
              >
                {w > 0.3 ? Math.round(w * 100) : ''}
              </span>
            ))}
          </FragmentRow>
        ))}
      </div>
      <p className="lab-note muted">Linhas: quem pergunta (query). Colunas: para quem olha (key). Cada linha soma 100%. Com a máscara causal, nenhum token vê o futuro (células vermelhas).</p>
      <div className="box mono" style={{ fontSize: 13 }}>Atenção(Q, K, V) = softmax(Q·Kᵀ / √d) · V</div>
    </Frame>
  );
}

function FragmentRow({ label, on, onPick, children }: { label: string; on: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <>
      <span className={`hl${on ? ' on' : ''}`} onClick={onPick}>{label}</span>
      {children}
    </>
  );
}

// ---------- arquitetura ----------

const PRESETS = {
  '1B': { d: 2048, L: 16, ff: 8192, V: 128256, heads: 32, kv: 8 },
  '8B': { d: 4096, L: 32, ff: 14336, V: 128256, heads: 32, kv: 8 },
  '70B': { d: 8192, L: 80, ff: 28672, V: 128256, heads: 64, kv: 8 },
};

export function TransformerLab({ onState }: LabProps) {
  const [size, setSize] = useState<keyof typeof PRESETS>('8B');
  const [i, setI] = useState(0);
  const [max, setMax] = useState(0);
  const m = PRESETS[size];
  const hd = m.d / m.heads;
  const attn = m.d * m.d * 2 + m.d * m.kv * hd * 2; // q,o + k,v (GQA)
  const mlp = 3 * m.d * m.ff;
  const perLayer = attn + mlp;
  const emb = m.V * m.d;
  const total = emb * 2 + perLayer * m.L;
  const BLOCKS = [
    { t: 'Tokens', s: '[seq]', d: 'O texto vira ids de tokens. Ex.: "O gato subiu" → [46, 12011, 98113].' },
    { t: 'Embedding', s: `[seq × ${m.d}]`, d: `Cada id vira um vetor de ${m.d} números (tabela de ${fmtBig(emb)} parâmetros). A posição entra via RoPE, girando Q e K conforme a posição.` },
    { t: 'RMSNorm', s: `[seq × ${m.d}]`, d: 'Normaliza a escala de cada vetor antes da atenção: estabiliza o treino.', rep: true },
    { t: `Atenção multi-cabeça (${m.heads} cabeças, ${m.kv} KV)`, s: `[seq × ${m.d}]`, d: `Cada token troca informação com os anteriores. ${m.heads} cabeças de ${hd} dimensões; com GQA, grupos de cabeças compartilham K e V (${m.kv} cabeças KV), o que encolhe o cache. ${fmtBig(attn)} parâmetros por camada.`, rep: true },
    { t: 'Soma residual', s: `[seq × ${m.d}]`, d: 'A saída da atenção é somada à entrada: cada bloco só "edita" o fluxo residual, não o substitui.', rep: true },
    { t: 'RMSNorm', s: `[seq × ${m.d}]`, d: 'Normaliza de novo, agora antes do MLP.', rep: true },
    { t: `MLP (SwiGLU, ${m.ff})`, s: `[seq × ${m.d}] → [seq × ${m.ff}] → [seq × ${m.d}]`, d: `Processa cada token isoladamente; é onde fica boa parte do "conhecimento". ${fmtBig(mlp)} parâmetros por camada, cerca de ${fmt((mlp / perLayer) * 100)}% da camada.`, rep: true },
    { t: 'Soma residual', s: `[seq × ${m.d}]`, d: `Fim do bloco. O bloco inteiro se repete ${m.L} vezes.`, rep: true },
    { t: 'Norm final + unembedding', s: `[seq × ${fmtBig(m.V)}]`, d: `Projeta o vetor do último token no vocabulário: um logit para cada um dos ${fmtBig(m.V)} tokens.` },
    { t: 'Softmax + amostragem', s: '[1 token]', d: 'Logits viram probabilidades; a amostragem escolhe o próximo token, que volta para o início do circuito.' },
  ];
  useReport(onState, { step: i, maxStep: max, last: BLOCKS.length - 1, size });
  const go = (n: number) => {
    setI(n);
    setMax((x) => Math.max(x, n));
    play('step');
  };

  return (
    <Frame title="Por dentro de um transformer (só decoder)" kind="transformer">
      <div className="row">
        <Seg value={size} options={Object.keys(PRESETS) as (keyof typeof PRESETS)[]} onChange={setSize} label="Tamanho" />
        <span className="mono muted" style={{ fontSize: 12 }}>{m.L} camadas · d={m.d} · ≈ {fmtBig(total)} parâmetros</span>
      </div>
      <div className="grid2">
        <div className="flow">
          {BLOCKS.map((b, n) => (
            <div key={n}>
              {n === 2 && <div className="farrow">┌ repete ×{m.L}</div>}
              <button className={`fnode${b.rep ? ' repeat' : ''}${n === i ? ' on' : n <= max ? ' done' : ''}`} onClick={() => go(n)}>
                {b.t}
                <small>{b.s}</small>
              </button>
              {n === 7 && <div className="farrow">└───────</div>}
            </div>
          ))}
        </div>
        <div className="box hl" style={{ alignSelf: 'start' }}>
          <div className="lab-sub">{i + 1}/{BLOCKS.length} · {BLOCKS[i].s}</div>
          <h3 style={{ fontSize: 18, marginBottom: 6 }}>{BLOCKS[i].t}</h3>
          <p className="lab-note">{BLOCKS[i].d}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn small" disabled={i === 0} onClick={() => go(i - 1)}>←</button>
            <button className="btn small primary" disabled={i === BLOCKS.length - 1} onClick={() => go(i + 1)}>próximo →</button>
          </div>
        </div>
      </div>
      <p className="lab-note muted">Dimensões inspiradas em modelos abertos populares (família Llama 3); contas aproximadas.</p>
    </Frame>
  );
}

// ---------- inferência ----------

export function InferenceLab({ onState }: LabProps) {
  const [prompt, setPrompt] = useState(2000);
  const [out, setOut] = useState(500);
  const [cache, setCache] = useState(true);
  const [seen, setSeen] = useState<{ on: boolean; off: boolean }>({ on: true, off: false });
  // custo relativo em "token-passes": prefill processa o prompt em paralelo; decode gera 1 token por passo
  const prefill = prompt;
  const decode = cache ? out : Array.from({ length: out }, (_, k) => prompt + k + 1).reduce((a, b) => a + b, 0);
  const total = prefill + decode;
  const ttft = 0.15 + prompt / 8000; // s, ilustrativo
  const tps = cache ? 60 : Math.max(0.5, 60 / (1 + (prompt + out / 2) / 300));
  const kv = kvCacheGB(32, 8, 128, prompt + out, 1);
  useReport(onState, { cache, seenOn: seen.on, seenOff: seen.off, total });

  return (
    <Frame title="Prefill, decode e cache KV" kind="inference">
      <Slider label="prompt (tokens)" value={prompt} min={100} max={32000} step={100} onChange={setPrompt} fmt={(v) => `${fmt(v / 1000, 1)}k`} />
      <Slider label="saída (tokens)" value={out} min={10} max={4000} step={10} onChange={setOut} fmt={fmt} />
      <Check label="usar cache KV" checked={cache} onChange={(v) => { setCache(v); setSeen((s) => ({ on: s.on || v, off: s.off || !v })); }} />
      <svg className="viz" viewBox="0 0 520 70" role="img" aria-label="Linha do tempo de prefill e decode">
        <rect x={0} y={18} width={Math.max(30, Math.min(200, (prefill / total) * 520))} height={30} fill="rgba(92,225,230,.35)" stroke="var(--cyan)" />
        <text x={6} y={38} fontSize={12}>prefill (paralelo)</text>
        {Array.from({ length: 28 }, (_, k) => {
          const x0 = Math.max(30, Math.min(200, (prefill / total) * 520)) + 4;
          const w = (520 - x0) / 28;
          return <rect key={k} x={x0 + k * w} y={18} width={w - 2} height={30} fill={cache ? 'rgba(61,255,122,.45)' : `rgba(255,61,90,${0.2 + k / 40})`} />;
        })}
        <text x={516} y={62} fontSize={11} textAnchor="end" fill="var(--dim)">decode: 1 token por passo →</text>
      </svg>
      <div className="stats">
        <Stat label="tempo até 1º token" value={`${fmt(ttft, 2)} s`} />
        <Stat label="tokens/s na geração" value={fmt(tps, tps < 10 ? 1 : 0)} tone={cache ? undefined : 'bad'} />
        <Stat label="trabalho (token-passes)" value={fmtBig(total)} tone={cache ? undefined : 'warn'} />
        <Stat label="cache KV (8B, bf16)" value={`${fmt(kv, 2)} GB`} />
      </div>
      <p className="lab-note">
        {cache
          ? <>Com cache, cada passo de decode processa <b>só o token novo</b> e reaproveita K e V já calculados. O custo é memória: o cache cresce com o contexto.</>
          : <>Sem cache, cada token novo recalcula K e V de <b>todo</b> o contexto: o trabalho cresce com o quadrado do tamanho. Ninguém serve modelo assim.</>}
      </p>
      <p className="lab-note muted">Números ilustrativos; a forma das curvas é o que importa.</p>
    </Frame>
  );
}
