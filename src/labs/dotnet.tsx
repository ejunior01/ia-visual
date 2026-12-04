import { useRef, useState } from 'react';
import { approvalReply, code, LAYERS, send, START_HISTORY, type Cfg, type Layer, type Msg, type Run } from '../ai/meai';
import { play } from '../sound';
import { Check, Frame, Stat, useReport, type LabProps } from './kit';

interface Report { run: Run; repeat: boolean; afterApproval: boolean }

/** Monte um pipeline de IChatClient (ChatClientBuilder) e veja uma pergunta atravessar as camadas. */
export function MeaiLab({ params, onState }: LabProps) {
  const [cfg, setCfg] = useState<Cfg>({ pipeline: (params?.pipeline as Layer[]) ?? [], approval: !!params?.approval });
  const cache = useRef(new Map<string, Msg[]>());
  const [sends, setSends] = useState(0);
  const [last, setLast] = useState<Report | null>(null);
  const [pending, setPending] = useState<{ history: Msg[]; response: Msg[] } | null>(null);

  const change = (next: Cfg) => {
    // como no exemplo da documentação, cada pipeline novo vem com um MemoryDistributedCache novo
    cache.current = new Map();
    setCfg(next);
    setSends(0);
    setLast(null);
    setPending(null);
    play('tab');
  };
  const move = (i: number, d: -1 | 1) => {
    const p = [...cfg.pipeline];
    const j = i + d;
    if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]];
    change({ ...cfg, pipeline: p });
  };

  const ask = () => {
    const run = send(cfg, START_HISTORY, cache.current);
    setLast({ run, repeat: sends > 0, afterApproval: false });
    setSends((n) => n + 1);
    setPending(run.approvalPending ? { history: START_HISTORY, response: run.response } : null);
    play(run.answered ? 'success' : 'error');
  };
  const decide = (ok: boolean) => {
    if (!pending) return;
    const h = approvalReply(pending.history, pending.response, ok);
    const run = send(cfg, h, cache.current);
    setLast({ run, repeat: false, afterApproval: true });
    setPending(run.approvalPending ? { history: h, response: run.response } : null);
    play(run.answered ? 'success' : 'error');
  };

  const r = last?.run;
  useReport(onState, {
    pipeline: cfg.pipeline.join('>'),
    approval: cfg.approval,
    sends,
    answered: !!r?.answered,
    modelCalls: r?.modelCalls ?? 0,
    toolCalls: r?.toolCalls ?? 0,
    spans: r?.spans ?? 0,
    unhandled: !!r?.unhandledCall,
    approvalPending: !!r?.approvalPending,
    repeatFree: !!(r && last?.repeat && r.answered && r.modelCalls === 0 && r.toolCalls === 0),
    approvedAnswer: !!(r && last?.afterApproval && r.answered && r.toolCalls > 0),
  });

  return (
    <Frame title="Pipeline de IChatClient (Microsoft.Extensions.AI)" kind="meai">
      <div className="meai-grid">
        <div>
          <div className="meai-h">camadas, da mais externa para a mais interna</div>
          <ol className="meai-stack">
            {cfg.pipeline.map((l, i) => {
              const L = LAYERS.find((x) => x.id === l)!;
              return (
                <li key={l} title={L.does}>
                  <code>{L.call}</code>
                  <span className="meai-cls">{L.cls}</span>
                  <span className="meai-btns">
                    <button className="btn ghost small" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`subir ${L.call}`}>↑</button>
                    <button className="btn ghost small" onClick={() => move(i, 1)} disabled={i === cfg.pipeline.length - 1} aria-label={`descer ${L.call}`}>↓</button>
                    <button className="btn ghost small" onClick={() => change({ ...cfg, pipeline: cfg.pipeline.filter((x) => x !== l) })} aria-label={`tirar ${L.call}`}>✕</button>
                  </span>
                </li>
              );
            })}
            <li className="meai-inner"><code>AsIChatClient(...)</code><span className="meai-cls">cliente do provedor (Claude)</span></li>
          </ol>
          <div className="meai-add">
            {LAYERS.filter((l) => !cfg.pipeline.includes(l.id)).map((l) => (
              <button key={l.id} className="btn small" title={l.does} onClick={() => change({ ...cfg, pipeline: [...cfg.pipeline, l.id] })}>+ {l.call}</button>
            ))}
          </div>
          <Check label={<>ferramenta exige aprovação: <code>ApprovalRequiredAIFunction</code></>} checked={cfg.approval} onChange={(v) => change({ ...cfg, approval: v })} />
          <pre className="json meai-code">{code(cfg)}</pre>
        </div>
        <div>
          <div className="meai-ask">
            <button className="btn primary small" onClick={ask}>{sends ? 'enviar a mesma pergunta de novo' : 'enviar a pergunta'}</button>
            {sends > 0 && <button className="btn ghost small" onClick={() => change(cfg)}>esvaziar o cache</button>}
          </div>
          {pending && (
            <div className="meai-approve">
              <span>O agente quer rodar <b>ObterPrevisao(cidade: "Curitiba")</b>.</span>
              <button className="btn primary small" onClick={() => decide(true)}>aprovar</button>
              <button className="btn ghost small" onClick={() => decide(false)}>negar</button>
            </div>
          )}
          <div className="meai-trace" aria-live="polite">
            {!r && <p className="muted">Monte o pipeline e envie a pergunta: "Preciso de guarda-chuva em Curitiba amanhã?". A ferramenta ObterPrevisao vai em ChatOptions.Tools.</p>}
            {r?.trace.map((t, i) => (
              <div key={i} className={`meai-line ${t.kind ?? ''}`} style={{ marginLeft: t.depth * 14 }}>
                <b>{t.who}</b> {t.text}
              </div>
            ))}
          </div>
          {r && (
            <div className="stats">
              <Stat label="chamadas ao modelo" value={r.modelCalls} />
              <Stat label="ferramenta executada" value={r.toolCalls} />
              <Stat label="spans" value={r.spans} />
              <Stat label="acertos de cache" value={r.cacheHits} />
            </div>
          )}
        </div>
      </div>
      <p className="lab-note muted">
        Ordem: "the first factory added is the outermost" (código do ChatClientBuilder). O comportamento de cada camada segue a documentação do IChatClient e o
        código do FunctionInvokingChatClient e do CachingChatClient. A pergunta, a ferramenta e as respostas do modelo são exemplos nossos; o modelo aqui é simulado.
      </p>
    </Frame>
  );
}
