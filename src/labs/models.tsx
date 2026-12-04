import { useMemo, useState } from 'react';
import { annStats, buildGraph, exactKnn, graphSearch, IMG_PRESETS, imageTokens, makePoints, MAX_SIDE, PATCH, QUERIES } from '../ai/vectorsearch';
import { Frame, Seg, Slider, Stat, useReport, type LabProps } from './kit';

// ---------------------------------------------------------------- busca aproximada

const PTS = makePoints(500);

export function AnnLab({ onState }: LabProps) {
  const [m, setM] = useState(2);
  const [ef, setEf] = useState(10);
  const [qid, setQid] = useState('d');
  const g = useMemo(() => buildGraph(PTS, m), [m]);
  const stats = useMemo(() => annStats(PTS, g, ef), [g, ef]);
  const q = QUERIES.find((x) => x.id === qid)!;
  const run = useMemo(() => graphSearch(PTS, g, q.p, Math.max(ef, 10), 10), [g, q, ef]);
  const truth = useMemo(() => new Set(exactKnn(PTS, q.p, 10)), [q]);
  const found = new Set(run.ids);
  const vis = new Set(run.visited);
  useReport(onState, { m, ef, minRecall: stats.minRecall, maxEvaluated: stats.maxEvaluated, total: PTS.length });

  const W = 100;
  return (
    <Frame title="Busca aproximada num grafo (a ideia do HNSW)" kind="ann">
      <div className="grid2">
        <Slider label="M · ligações por ponto" value={m} min={1} max={8} onChange={setM} />
        <Slider label="ef · tamanho da lista de busca" value={ef} min={10} max={64} onChange={setEf} />
      </div>
      <Seg value={qid} onChange={setQid} label="Consulta" options={QUERIES.map((x) => ({ v: x.id, l: x.l }))} />
      <svg viewBox={`0 0 ${W} ${W}`} style={{ width: '100%', maxWidth: 460, aspectRatio: '1', display: 'block', margin: '0 auto', background: 'var(--sunk)', border: '1px solid var(--line)', borderRadius: 4 }} role="img" aria-label="Pontos, ligações visitadas e resultado da busca">
        {run.visited.map((i) => g[i].filter((j) => vis.has(j) && j > i).map((j) => (
          <line key={`${i}-${j}`} x1={PTS[i][0] * W} y1={PTS[i][1] * W} x2={PTS[j][0] * W} y2={PTS[j][1] * W} stroke="var(--line-2)" strokeWidth={0.25} />
        )))}
        {PTS.map((p, i) => {
          const isT = truth.has(i);
          const isF = found.has(i);
          const fill = isF && isT ? 'var(--green)' : isT ? 'var(--red)' : isF ? 'var(--amber)' : vis.has(i) ? 'var(--ink-2)' : 'var(--line)';
          return <circle key={i} cx={p[0] * W} cy={p[1] * W} r={isT || isF ? 1.1 : 0.6} fill={fill} />;
        })}
        <circle cx={PTS[0][0] * W} cy={PTS[0][1] * W} r={1.6} fill="none" stroke="var(--cyan)" strokeWidth={0.4} />
        <path d={`M${q.p[0] * W - 2} ${q.p[1] * W}h4M${q.p[0] * W} ${q.p[1] * W - 2}v4`} stroke="var(--bright)" strokeWidth={0.5} />
      </svg>
      <p className="lab-note muted" style={{ textAlign: 'center' }}>
        <span className="ok-t">●</span> achado e certo · <span className="bad-t">●</span> vizinho real que escapou · <span className="warn-t">●</span> achado, mas não está entre os 10 mais próximos · <span style={{ color: 'var(--cyan)' }}>○</span> ponto de entrada
      </p>
      <div className="stats">
        <Stat label="recall@10 nesta consulta" value={`${Math.round(stats.per.find((x) => x.id === qid)!.recall * 100)}%`} tone={stats.per.find((x) => x.id === qid)!.recall < 1 ? 'bad' : undefined} />
        <Stat label={`distâncias calculadas (de ${PTS.length})`} value={run.evaluated} />
        <Stat label="pior recall nas 4 consultas" value={`${Math.round(stats.minRecall * 100)}%`} tone={stats.minRecall < 1 ? 'warn' : undefined} />
        <Stat label="maior custo nas 4 consultas" value={stats.maxEvaluated} />
      </div>
      <p className="lab-note muted">
        A busca exata calcula as {PTS.length} distâncias. O grafo começa no ponto de entrada e só segue vizinhos que melhoram a lista. Simplificação
        de uma camada; o HNSW (Malkov e Yashunin) empilha camadas para começar com saltos longos.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- tokens de imagem

export function VisionLab({ onState }: LabProps) {
  const [preset, setPreset] = useState('tela');
  const [scale, setScale] = useState(100);
  const [count, setCount] = useState(1000);
  const [price, setPrice] = useState(1);
  const base = IMG_PRESETS.find((p) => p.id === preset)!;
  const w = Math.max(1, Math.round((base.w * scale) / 100));
  const h = Math.max(1, Math.round((base.h * scale) / 100));
  const cols = Math.ceil(w / PATCH);
  const rows = Math.ceil(h / PATCH);
  const tokens = imageTokens(w, h);
  const cost = (tokens * count * price) / 1e6;
  useReport(onState, { preset, scale, w, h, tokens });

  const box = 300;
  const k = box / Math.max(w, h);
  const step = PATCH * k;
  return (
    <Frame title="Quanto custa uma imagem em tokens" kind="vision">
      <Seg value={preset} onChange={(v) => { setPreset(v); setScale(100); }} label="Imagem" options={IMG_PRESETS.map((p) => ({ v: p.id, l: p.l }))} />
      <Slider label="redimensionar antes de enviar" value={scale} min={10} max={100} onChange={setScale} fmt={(v) => `${v}% → ${w}×${h}`} />
      <svg viewBox={`-1 -1 ${w * k + 2} ${h * k + 2}`} style={{ width: '100%', maxWidth: (320 * w) / Math.max(w, h), display: 'block', margin: '0 auto' }} role="img" aria-label={`${cols} por ${rows} blocos de 28 pixels`}>
        <rect x={0} y={0} width={w * k} height={h * k} fill="rgba(61,255,122,0.06)" stroke="var(--green)" strokeWidth={1} />
        {step >= 3 && Array.from({ length: cols - 1 }, (_, i) => <line key={`c${i}`} x1={(i + 1) * step} y1={0} x2={(i + 1) * step} y2={h * k} stroke="var(--line-2)" strokeWidth={0.5} />)}
        {step >= 3 && Array.from({ length: rows - 1 }, (_, i) => <line key={`r${i}`} x1={0} y1={(i + 1) * step} x2={w * k} y2={(i + 1) * step} stroke="var(--line-2)" strokeWidth={0.5} />)}
      </svg>
      <p className="lab-note mono" style={{ textAlign: 'center' }}>⌈{w}/28⌉ × ⌈{h}/28⌉ = {cols} × {rows} = <b>{tokens.toLocaleString('pt-BR')}</b> tokens visuais</p>
      <div className="grid2">
        <Slider label="imagens por mês" value={count} min={100} max={100000} step={100} onChange={setCount} fmt={(v) => v.toLocaleString('pt-BR')} />
        <Slider label="US$ por milhão de tokens" value={price} min={0.1} max={15} step={0.1} onChange={setPrice} fmt={(v) => `US$ ${v.toFixed(2)}`} />
      </div>
      <div className="stats">
        <Stat label="tokens por imagem" value={tokens.toLocaleString('pt-BR')} />
        <Stat label="custo das imagens no mês" value={`US$ ${cost.toFixed(2)}`} />
      </div>
      {Math.max(w, h) > MAX_SIDE && <p className="lab-note bad-t">Acima de 8000×8000 px a imagem é recusada.</p>}
      <p className="lab-note muted">
        Fórmula da documentação de visão do Claude. Cada modelo tem um limite de lado longo e de tokens visuais; imagens acima dele são reduzidas antes, então
        para imagens grandes o número acima é um teto. O preço é um valor de exemplo: use o da tabela do modelo.
      </p>
    </Frame>
  );
}
