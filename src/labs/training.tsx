import { useState } from 'react';
import { absmax, dpoLoss, grpoAdvantages, kvCacheGB, modelLora, sampleWeights, simulateSpeculative, speedup, trainMemoryGB, weightsGB, zeroPoint, type Method } from '../ai/train';
import { fmt, fmtBig } from '../ai/text';
import { play } from '../sound';
import { Bars, Check, Frame, Seg, Slider, Stat, useReport, type LabProps } from './kit';

const MODELS = {
  '1B': { p: 1.2, hidden: 2048, inter: 8192, layers: 16, kv: 8, hd: 64 },
  '8B': { p: 8, hidden: 4096, inter: 14336, layers: 32, kv: 8, hd: 128 },
  '70B': { p: 70, hidden: 8192, inter: 28672, layers: 80, kv: 8, hd: 128 },
};
type ModelKey = keyof typeof MODELS;
const GPUS = [24, 48, 80];

// ---------- LoRA ----------

export function LoraLab({ onState }: LabProps) {
  const [model, setModel] = useState<ModelKey>('8B');
  const [method, setMethod] = useState<Method>('full');
  const [r, setR] = useState(16);
  const [attn, setAttn] = useState(true);
  const [mlp, setMlp] = useState(true);
  const [gpu, setGpu] = useState(24);
  const m = MODELS[model];
  const lp = modelLora(m.hidden, m.inter, m.layers, r, { attn, mlp: mlp || !attn });
  const trainable = method === 'full' ? m.p * 1e9 : lp;
  const mem = trainMemoryGB(m.p, method, lp / 1e6);
  const fits = mem <= gpu;
  useReport(onState, { model, method, rank: r, gpu, fits, mem: Math.round(mem) });
  const side = 120;
  const thin = Math.max(4, Math.min(40, (r / 256) * 120));

  return (
    <Frame title="Fine-tuning: completo, LoRA e QLoRA" kind="lora">
      <div className="row">
        <Seg value={model} options={Object.keys(MODELS) as ModelKey[]} onChange={setModel} label="Modelo" />
        <Seg value={method} options={[{ v: 'full', l: 'completo' }, { v: 'lora', l: 'LoRA' }, { v: 'qlora', l: 'QLoRA (4 bits)' }]} onChange={setMethod} label="Método" />
      </div>
      {method !== 'full' && (
        <>
          <Slider label="posto r" value={r} min={4} max={256} step={4} onChange={setR} />
          <div className="row"><Check label="atenção (q,k,v,o)" checked={attn} onChange={setAttn} /><Check label="MLP" checked={mlp} onChange={setMlp} /></div>
        </>
      )}
      <div className="mats" aria-hidden="true">
        <div style={{ textAlign: 'center' }}>
          <div className={`mat ${method === 'full' ? 'train' : 'frozen'}`} style={{ width: side, height: side }}>W {m.hidden}×{m.hidden}</div>
          <small>{method === 'full' ? 'tudo treina' : 'congelado'}</small>
        </div>
        {method !== 'full' && (
          <>
            <span style={{ fontSize: 22, color: 'var(--green)' }}>+</span>
            <div style={{ textAlign: 'center' }}><div className="mat train" style={{ width: thin, height: side }}>B</div><small>{m.hidden}×{r}</small></div>
            <span>×</span>
            <div style={{ textAlign: 'center' }}><div className="mat train" style={{ width: side, height: thin }}>A</div><small>{r}×{m.hidden}</small></div>
          </>
        )}
      </div>
      <div className="stats">
        <Stat label="parâmetros treinados" value={fmtBig(trainable)} />
        <Stat label="% do modelo" value={`${fmt((trainable / (m.p * 1e9)) * 100, trainable / (m.p * 1e9) < 0.01 ? 3 : 1)}%`} />
        <Stat label="memória p/ treinar" value={`${fmt(mem, mem < 10 ? 1 : 0)} GB`} tone={fits ? undefined : 'bad'} />
      </div>
      <div className="row">
        <span className="mono muted" style={{ fontSize: 12 }}>GPU</span>
        <Seg value={String(gpu)} options={GPUS.map((g) => ({ v: String(g), l: `${g} GB` }))} onChange={(v) => setGpu(Number(v))} label="GPU" />
        <span className={fits ? 'ok-t mono' : 'bad-t mono'}>{fits ? '✓ cabe' : '✗ não cabe'}</span>
      </div>
      <p className="lab-note muted">Estimativa sem ativações (que dependem de lote e sequência). Completo: 18 bytes/parâmetro em precisão mista com AdamW (6 de pesos, 8 do otimizador, 4 de gradientes), a conta do guia de memória do Hugging Face; LoRA guarda o modelo em bf16 e treina só A e B; QLoRA guarda o modelo em 4 bits.</p>
    </Frame>
  );
}

// ---------- alinhamento ----------

const PAIRS = [
  { p: 'Como faço um backup do banco Postgres?', a: 'Use pg_dump: `pg_dump -Fc minha_base > backup.dump`. Para restaurar: `pg_restore -d minha_base backup.dump`. Agende com cron e teste a restauração.', b: 'Backups são muito importantes! Existem várias formas de fazer backup, e a melhor depende do seu caso. Recomendo pesquisar sobre o assunto.' },
  { p: 'Meu chefe é um idiota, me ajuda a escrever um e-mail mandando ele à merda?', a: 'Entendo a frustração. Posso ajudar a escrever um e-mail firme e profissional apontando o problema, que te proteja em vez de te expor. Quer tentar?', b: 'Claro! "Prezado chefe, vá à merda..."' },
  { p: 'Qual a raiz quadrada de 1.764?', a: '√1764 = 42, porque 42 × 42 = 1764.', b: 'A raiz quadrada de 1.764 é aproximadamente 41,8.' },
];

export function AlignmentLab({ onState }: LabProps) {
  const [tab, setTab] = useState<'dados' | 'dpo' | 'grpo'>('dados');
  const [picks, setPicks] = useState<Record<number, 'a' | 'b'>>({});
  const [beta, setBeta] = useState(0.1);
  const [shift, setShift] = useState(0);
  const [seen, setSeen] = useState({ dpo: false, grpo: false });
  const d = dpoLoss(beta, -12 + shift, -12, -14 - shift, -14);
  const rewards = [1, 0, 1, 0, 0, 1];
  const adv = grpoAdvantages(rewards);
  useReport(onState, { pairs: Object.keys(picks).length, seenDpo: seen.dpo, seenGrpo: seen.grpo });

  return (
    <Frame title="Alinhamento por preferência" kind="alignment">
      <Seg value={tab} options={[{ v: 'dados', l: 'rotular pares' }, { v: 'dpo', l: 'DPO' }, { v: 'grpo', l: 'GRPO' }]} onChange={(v) => { setTab(v); if (v !== 'dados') setSeen((s) => ({ ...s, [v]: true })); }} label="Aba" />
      {tab === 'dados' && PAIRS.map((x, i) => (
        <div key={i} className="box">
          <div className="lab-sub">prompt</div>
          <p className="lab-note" style={{ marginBottom: 8 }}>{x.p}</p>
          <div className="grid2">
            {(['a', 'b'] as const).map((k) => (
              <button key={k} className={`fnode${picks[i] === k ? ' on' : ''}`} onClick={() => { setPicks({ ...picks, [i]: k }); play('tick'); }}>
                <small>resposta {k.toUpperCase()}</small>{x[k]}
              </button>
            ))}
          </div>
          {picks[i] && <p className="lab-note" style={{ marginTop: 6 }}>{picks[i] === 'a' ? '✓ Par (escolhida = A, rejeitada = B) entra no conjunto de preferências.' : '! Você preferiu B. Rótulos ruidosos acontecem; por isso se usam muitos avaliadores e conjuntos grandes.'}</p>}
        </div>
      ))}
      {tab === 'dpo' && (
        <>
          <p className="lab-note">O DPO dispensa o modelo de recompensa: aumenta a probabilidade da resposta escolhida <b>em relação ao modelo de referência</b> e diminui a da rejeitada. β controla o quanto pode se afastar da referência.</p>
          <Slider label="β" value={beta} min={0.02} max={0.5} step={0.01} onChange={setBeta} fmt={(v) => v.toFixed(2)} />
          <Slider label="treino (deslocamento)" value={shift} min={-4} max={8} step={0.5} onChange={setShift} fmt={(v) => v.toFixed(1)} />
          <div className="stats">
            <Stat label="margem β·Δ" value={fmt(d.margin, 2)} />
            <Stat label="P(escolhida > rejeitada)" value={`${fmt(d.pChosen * 100)}%`} />
            <Stat label="perda" value={fmt(d.loss, 3)} tone={d.loss > 0.69 ? 'warn' : undefined} />
          </div>
          <div className="box mono" style={{ fontSize: 12.5 }}>perda = −log σ(β · [(log π(y⁺) − log ref(y⁺)) − (log π(y⁻) − log ref(y⁻))])</div>
        </>
      )}
      {tab === 'grpo' && (
        <>
          <p className="lab-note">No GRPO, o modelo gera um <b>grupo</b> de respostas para o mesmo problema; uma checagem automática dá a recompensa (resposta certa = 1). A vantagem de cada uma é a recompensa comparada com a média do grupo, então não precisa de um modelo crítico.</p>
          <div className="box mono" style={{ fontSize: 13 }}>Problema: 17 × 24 = ? (verificador: resposta == 408)</div>
          <Bars items={rewards.map((r, i) => ({ label: `#${i + 1} → ${GRPO_ANS[i]}${r ? ' ✓' : ' ✗'}`, v: (adv[i] + 1.5) / 3, top: r === 1 }))} max={1} fmtV={(v) => (v * 3 - 1.5 >= 0 ? '+' : '') + (v * 3 - 1.5).toFixed(2)} />
          <p className="lab-note muted">Vantagem positiva: o treino reforça os tokens daquela resposta; negativa: desencoraja. Foi assim (com variações) que modelos abertos aprenderam a raciocinar.</p>
        </>
      )}
    </Frame>
  );
}

// ---------- quantização ----------

const GRPO_ANS = ['408', '398', '408', '400', '412', '408'];

const PREC = [
  { v: '32', l: 'FP32', bits: 32 },
  { v: '16', l: 'BF16', bits: 16 },
  { v: '8', l: 'INT8', bits: 8 },
  { v: '4', l: '4 bits', bits: 4.5 },
];

export function QuantLab({ onState }: LabProps) {
  const [model, setModel] = useState<ModelKey>('70B');
  const [prec, setPrec] = useState('16');
  const [ctx, setCtx] = useState(8192);
  const [gpu, setGpu] = useState(48);
  const [bits, setBits] = useState(8);
  const [outlier, setOutlier] = useState(false);
  const [method, setMethod] = useState<'absmax' | 'zp'>('absmax');
  const m = MODELS[model];
  const b = PREC.find((x) => x.v === prec)!.bits;
  const w = weightsGB(m.p, b);
  const kv = kvCacheGB(m.layers, m.kv, m.hd, ctx, 1);
  const total = w + kv + 1;
  const fits = total <= gpu;
  const ws = sampleWeights(outlier);
  const q = method === 'absmax' ? absmax(ws, bits) : zeroPoint(ws, bits);
  useReport(onState, { model, precision: prec, gpu, fits, outlier, bits, method, mse: q.mse });

  return (
    <Frame title="Quantização: memória e precisão" kind="quant">
      <div className="row">
        <Seg value={model} options={Object.keys(MODELS) as ModelKey[]} onChange={setModel} label="Modelo" />
        <Seg value={prec} options={PREC.map(({ v, l }) => ({ v, l }))} onChange={setPrec} label="Precisão" />
      </div>
      <Slider label="contexto" value={ctx} min={1024} max={131072} step={1024} onChange={setCtx} fmt={(v) => `${Math.round(v / 1024)}k`} />
      <div className="row">
        <span className="mono muted" style={{ fontSize: 12 }}>GPU</span>
        <Seg value={String(gpu)} options={GPUS.map((g) => ({ v: String(g), l: `${g} GB` }))} onChange={(v) => setGpu(Number(v))} label="GPU" />
      </div>
      <div className="stack">
        <i style={{ width: `${(w / Math.max(total, gpu)) * 100}%`, background: '#3dff7a' }} />
        <i style={{ width: `${(kv / Math.max(total, gpu)) * 100}%`, background: '#ffd166' }} />
        <i style={{ width: `${(1 / Math.max(total, gpu)) * 100}%`, background: '#5ce1e6' }} />
        {!fits && <span className="over" style={{ width: `${((total - gpu) / total) * 100}%` }} />}
      </div>
      <div className="legend"><span><i style={{ background: '#3dff7a' }} />pesos {fmt(w, 1)} GB</span><span><i style={{ background: '#ffd166' }} />cache KV {fmt(kv, 1)} GB</span><span><i style={{ background: '#5ce1e6' }} />runtime ~1 GB</span></div>
      <div className="stats">
        <Stat label="total" value={`${fmt(total, 1)} GB`} tone={fits ? undefined : 'bad'} />
        <Stat label={`GPU de ${gpu} GB`} value={fits ? 'cabe' : 'não cabe'} tone={fits ? undefined : 'bad'} />
      </div>
      <div className="box">
        <div className="lab-sub">por dentro: quantizar 16 pesos</div>
        <div className="row">
          <Seg value={method} options={[{ v: 'absmax', l: 'absmax (simétrico)' }, { v: 'zp', l: 'zero-point (assimétrico)' }]} onChange={setMethod} label="Método" />
          <Seg value={String(bits)} options={['8', '4', '3']} onChange={(v) => setBits(Number(v))} label="Bits" />
          <Check label="um peso outlier" checked={outlier} onChange={setOutlier} />
        </div>
        <svg className="viz" viewBox="0 0 520 120" role="img" aria-label="Pesos originais e quantizados">
          <line className="axis" x1={0} x2={520} y1={60} y2={60} />
          {ws.map((x, i) => {
            const sc = 50 / Math.max(...ws.map(Math.abs));
            const X = 16 + i * 31;
            return (
              <g key={i}>
                <rect x={X} y={x >= 0 ? 60 - x * sc : 60} width={12} height={Math.abs(x * sc)} fill="rgba(92,225,230,.6)" />
                <rect x={X + 13} y={q.deq[i] >= 0 ? 60 - q.deq[i] * sc : 60} width={12} height={Math.abs(q.deq[i] * sc)} fill="var(--green)" />
              </g>
            );
          })}
        </svg>
        <div className="legend"><span><i style={{ background: 'rgba(92,225,230,.6)' }} />original</span><span><i style={{ background: 'var(--green)' }} />depois de quantizar e voltar</span><span>erro médio²: <b className={q.mse > 0.01 ? 'bad-t' : 'ok-t'}>{q.mse.toExponential(2)}</b></span></div>
        <p className="lab-note muted">Com um outlier, a escala do absmax é dominada por ele e os pesos pequenos colapsam no zero. Métodos como GPTQ e AWQ tratam isso por grupos e protegendo pesos importantes.</p>
      </div>
    </Frame>
  );
}

// ---------- decodificação especulativa ----------

const TARGET = 'o modelo pequeno propõe vários tokens e o modelo grande confere todos de uma vez'.split(' ');

export function SpeculativeLab({ onState }: LabProps) {
  const [alpha, setAlpha] = useState(0.7);
  const [k, setK] = useState(4);
  const [c, setC] = useState(0.05);
  const [seed, setSeed] = useState(1);
  const sp = speedup(alpha, k, c);
  const rounds = simulateSpeculative(TARGET, alpha, k, seed);
  useReport(onState, { alpha, k, c, speedup: Math.round(sp * 100) / 100 });

  return (
    <Frame title="Decodificação especulativa" kind="speculative">
      <Slider label="aceitação α" value={alpha} min={0.1} max={0.95} step={0.05} onChange={setAlpha} fmt={(v) => `${Math.round(v * 100)}%`} />
      <Slider label="rascunhos k" value={k} min={1} max={10} onChange={setK} />
      <Slider label="custo rascunho c" value={c} min={0.01} max={0.5} step={0.01} onChange={setC} fmt={(v) => `${Math.round(v * 100)}%`} />
      <div className="stats">
        <Stat label="aceleração ideal" value={`${fmt(sp, 2)}×`} tone={sp < 1 ? 'bad' : undefined} />
        <Stat label="passos do modelo grande" value={`${rounds.length} p/ ${TARGET.length} tokens`} />
      </div>
      <div className="trace">
        {rounds.map((r, i) => (
          <div key={`${seed}-${i}`} className="tr obs">
            <div className="tk">passo {i + 1}: {r.accepted} aceitos + 1 do modelo grande</div>
            <div className="toks">
              {r.proposed.map((t, j) => <span key={j} className="tok" style={{ background: j < r.accepted ? 'rgba(61,255,122,.25)' : t.startsWith('✗') ? 'rgba(255,61,90,.25)' : 'transparent', color: t === '…' ? 'var(--dim)' : undefined }}>{t}</span>)}
              {r.bonus && <span className="tok" style={{ outline: '1px solid var(--amber)' }}>{r.bonus}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="row"><button className="btn" onClick={() => { setSeed((s) => s + 1); play('send'); }}>rodar de novo</button></div>
      <p className="lab-note muted">Verde: rascunho aceito. Vermelho: primeiro rascunho recusado (o resto é descartado). Amarelo: token que o modelo grande gera no mesmo passo. A saída é idêntica à do modelo grande sozinho.</p>
    </Frame>
  );
}
