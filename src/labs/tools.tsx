import { useState } from 'react';
import { runTool, TOOLS } from '../ai/agent';
import { chunk, chunkAnswer, conceptsOf, DOCS, evaluate, MANUAL, MANUAL_QUERY, QUERIES, search, type ChunkStrategy, type SearchMode } from '../ai/rag';
import { ragPrompt } from '../ai/live';
import { lintTool } from '../ai/schema';
import { fmt } from '../ai/text';
import { play } from '../sound';
import { Check, Frame, Json, LiveRun, Seg, Slider, Stat, useReport, type LabProps } from './kit';

// ---------- ciclo de tool use (Messages API) ----------

const toolDef = (name: string) => {
  const t = TOOLS.find((x) => x.name === name)!;
  return { name: t.name, description: t.description, input_schema: t.inputSchema };
};

function scenario(parallel: boolean) {
  const user = parallel ? 'Quanto é 351 reais em dólar e em euro?' : 'Quanto é 15% de R$ 2.340?';
  const calls = parallel
    ? [
        { id: 'toolu_01A', name: 'converter_moeda', input: { valor: 351, de: 'BRL', para: 'USD' } },
        { id: 'toolu_01B', name: 'converter_moeda', input: { valor: 351, de: 'BRL', para: 'EUR' } },
      ]
    : [{ id: 'toolu_01A', name: 'calculadora', input: { expressao: '2340 * 15%' } }];
  const results = calls.map((c) => ({ ...c, out: runTool(c.name, c.input).output }));
  const tools = parallel ? [toolDef('converter_moeda')] : [toolDef('calculadora')];
  const assistant1 = [
    { type: 'text', text: parallel ? 'Vou converter para as duas moedas.' : 'Vou calcular com precisão.' },
    ...calls.map((c) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.input })),
  ];
  const final = parallel
    ? `R$ 351 dão cerca de US$ ${(results[0].out as any).valor} e € ${(results[1].out as any).valor} (cotações fictícias do curso).`
    : `15% de R$ 2.340 são R$ ${(results[0].out as any).resultado}.`;
  return [
    {
      t: '1. Sua aplicação chama a API',
      who: 'app → API',
      d: 'Você manda as ferramentas disponíveis (nome, descrição, JSON Schema) junto com a conversa. O modelo nunca executa nada: ele só pode pedir.',
      json: { model: 'claude-sonnet-5-5', max_tokens: 1024, tools, messages: [{ role: 'user', content: user }] },
    },
    {
      t: '2. O modelo pede ferramenta',
      who: 'API → app',
      d: `A resposta termina com stop_reason "tool_use" e ${calls.length > 1 ? 'dois blocos tool_use (chamadas em paralelo)' : 'um bloco tool_use'} com o input já validável pelo schema.`,
      json: { id: 'msg_01X', role: 'assistant', content: assistant1, stop_reason: 'tool_use' },
    },
    {
      t: '3. Seu código executa',
      who: 'app',
      d: 'Aqui roda código de verdade (neste curso, no seu navegador). É o ponto para validar input, checar permissão e pedir aprovação humana.',
      json: results.map((r) => ({ ferramenta: r.name, input: r.input, resultado: r.out })),
    },
    {
      t: '4. Devolve o resultado',
      who: 'app → API',
      d: 'Reenvia a conversa inteira: a resposta do assistente e uma mensagem "user" com um tool_result por tool_use, ligado pelo tool_use_id.',
      json: {
        model: 'claude-sonnet-5-5',
        tools,
        messages: [
          { role: 'user', content: user },
          { role: 'assistant', content: assistant1 },
          { role: 'user', content: results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: JSON.stringify(r.out) })) },
        ],
      },
    },
    {
      t: '5. Resposta final',
      who: 'API → app',
      d: 'Com os resultados no contexto, o modelo responde e para com "end_turn". Se precisasse de mais dados, pediria outra ferramenta e o ciclo repetiria: isso já é um agente.',
      json: { id: 'msg_01Y', role: 'assistant', content: [{ type: 'text', text: final }], stop_reason: 'end_turn' },
    },
  ];
}

export function ToolLoopLab({ onState }: LabProps) {
  const [parallel, setParallel] = useState(false);
  const [i, setI] = useState(0);
  const [max, setMax] = useState(0);
  const steps = scenario(parallel);
  useReport(onState, { step: i, maxStep: max, parallel });
  const go = (n: number) => {
    setI(n);
    setMax((m) => Math.max(m, n));
    play(n === 4 ? 'commit' : 'step');
  };
  return (
    <Frame title="O ciclo de uso de ferramentas" kind="toolloop">
      <div className="row">
        <Seg value={parallel ? 'p' : 's'} options={[{ v: 's', l: 'uma ferramenta' }, { v: 'p', l: 'chamadas paralelas' }]} onChange={(v) => { setParallel(v === 'p'); setI(0); setMax(0); }} label="Cenário" />
      </div>
      <div className="row tight">
        {steps.map((s, n) => (
          <button key={n} className={`chip${n === i ? ' on' : ''}`} onClick={() => go(n)} style={{ opacity: n <= max || n === max + 1 ? 1 : 0.5 }}>{s.t}</button>
        ))}
      </div>
      <div className="box hl">
        <div className="lab-sub">{steps[i].who}</div>
        <p className="lab-note">{steps[i].d}</p>
      </div>
      <Json value={steps[i].json} className={steps[i].who.startsWith('API') ? 's2c' : 'c2s'} />
      <div className="row">
        <button className="btn" disabled={i === 0} onClick={() => go(i - 1)}>←</button>
        <button className="btn primary" disabled={i === steps.length - 1} onClick={() => go(i + 1)}>próximo passo →</button>
      </div>
    </Frame>
  );
}

// ---------- linter de definição de ferramenta ----------

const BAD = `{
  "name": "run",
  "description": "Busca pedido",
  "input_schema": {
    "type": "object",
    "properties": {
      "id": { "type": "string" },
      "status": { "type": "string", "description": "status do pedido" }
    }
  }
}`;

export function ToolSchemaLab({ onState }: LabProps) {
  const [text, setText] = useState(BAD);
  let parsed: unknown;
  let err = '';
  try { parsed = JSON.parse(text); } catch (e) { err = (e as Error).message; }
  const r = err ? { items: [{ level: 'erro' as const, message: `JSON inválido: ${err}` }], score: 0 } : lintTool(parsed);
  useReport(onState, { score: r.score });
  return (
    <Frame title="Projete uma boa ferramenta" kind="toolschema">
      <textarea className="field" rows={14} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Definição da ferramenta" />
      <div className="stats">
        <Stat label="nota" value={`${r.score}/100`} tone={r.score < 60 ? 'bad' : r.score < 90 ? 'warn' : undefined} />
      </div>
      <div className="trace">
        {r.items.map((it, i) => (
          <div key={i} className={`tr ${it.level === 'erro' ? 'block' : it.level === 'aviso' ? 'warnl' : 'obs'}`}><p>{it.level === 'ok' ? '✓' : it.level === 'erro' ? '✗' : '!'} {it.message}</p></div>
        ))}
      </div>
      <div className="row">
        <button className="btn ghost small" onClick={() => setText(BAD)}>voltar ao exemplo ruim</button>
      </div>
    </Frame>
  );
}

// ---------- chunking ----------

export function ChunkingLab({ onState }: LabProps) {
  const [strategy, setStrategy] = useState<ChunkStrategy>('fixo');
  const [size, setSize] = useState(16);
  const [overlap, setOverlap] = useState(0);
  const chunks = chunk(MANUAL, strategy, size, overlap);
  const ans = chunkAnswer(chunks);
  useReport(onState, { strategy, size, overlap, chunks: chunks.length, complete: ans.complete });
  return (
    <Frame title="Chunking: como quebrar documentos" kind="chunking">
      <div className="row">
        <Seg value={strategy} options={[{ v: 'fixo', l: 'tamanho fixo' }, { v: 'frase', l: 'por frase' }, { v: 'paragrafo', l: 'por parágrafo' }]} onChange={setStrategy} label="Estratégia" />
      </div>
      {strategy !== 'paragrafo' && <Slider label="tamanho (palavras)" value={size} min={8} max={80} onChange={setSize} />}
      {strategy !== 'paragrafo' && <Slider label="sobreposição" value={overlap} min={0} max={strategy === 'frase' ? 1 : 30} onChange={setOverlap} fmt={(v) => (strategy === 'frase' ? (v ? '1 frase' : 'não') : String(v))} />}
      <div className="box mono" style={{ fontSize: 13 }}>Pergunta: “{MANUAL_QUERY}?”</div>
      <div className="stats">
        <Stat label="pedaços" value={chunks.length} />
        <Stat label="pedaço recuperado" value={`#${ans.top.id + 1}`} />
        <Stat label="resposta completa?" value={ans.complete ? 'sim' : 'não'} tone={ans.complete ? undefined : 'bad'} />
      </div>
      {!ans.complete && <p className="lab-note warn-t">O pedaço mais relevante {ans.hasWhen ? 'fala do fim de semana, mas o telefone ficou em outro pedaço' : ans.hasPhone ? 'tem o telefone, mas perdeu de quem ele é' : 'não tem a resposta'}. O modelo responderia pela metade, ou inventaria.</p>}
      <div className="trace" style={{ maxHeight: 340, overflowY: 'auto' }}>
        {chunks.map((c) => (
          <div key={c.id} className={`tr ${c.id === ans.top.id ? (ans.complete ? 'final' : 'warnl') : 'think'}`}>
            <div className="tk">#{c.id + 1}{c.id === ans.top.id ? ' · recuperado' : ''}</div>
            <p style={{ fontStyle: 'normal' }}>{c.text}</p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

// ---------- busca ----------

export function RetrievalLab({ onState }: LabProps) {
  const [q, setQ] = useState(QUERIES[0].q);
  const [mode, setMode] = useState<SearchMode>('bm25');
  const [rr, setRr] = useState(false);
  const [k, setK] = useState(1);
  const res = search(q, mode, rr).slice(0, 4);
  const ev = evaluate(mode, rr, k);
  useReport(onState, { mode, rerank: rr, k, recall: Math.round(ev.recall * 100) / 100, mrr: Math.round(ev.mrr * 100) / 100 });
  return (
    <Frame title="Busca lexical, vetorial e híbrida" kind="retrieval">
      <div className="row tight">
        {QUERIES.map((x) => <button key={x.q} className={`chip${x.q === q ? ' on' : ''}`} onClick={() => { setQ(x.q); play('tab'); }}>{x.q}</button>)}
      </div>
      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Consulta" />
      <div className="row">
        <Seg value={mode} options={[{ v: 'bm25', l: 'BM25 (palavras)' }, { v: 'vetorial', l: 'vetorial (sentido)' }, { v: 'hibrida', l: 'híbrida (RRF)' }]} onChange={setMode} label="Modo" />
        <Check label="reranking" checked={rr} onChange={setRr} />
      </div>
      <p className="lab-note muted">Conceitos detectados na consulta: {conceptsOf(q).join(', ') || '—'}</p>
      <div className="trace">
        {res.length ? res.map((r, i) => {
          const d = DOCS.find((x) => x.id === r.id)!;
          return (
            <div key={r.id} className={`tr ${i === 0 ? 'final' : 'think'}`}>
              <div className="tk">#{i + 1} · {d.title} · {fmt(r.score, 3)}</div>
              <p style={{ fontStyle: 'normal' }}>{d.text}</p>
            </div>
          );
        }) : <p className="lab-note bad-t">Nada encontrado: nenhuma palavra (ou conceito) em comum.</p>}
      </div>
      <div className="box">
        <div className="lab-sub">avaliação nas {QUERIES.length} consultas rotuladas</div>
        <Slider label="k" value={k} min={1} max={5} onChange={setK} />
        <div className="stats">
          <Stat label={`recall@${k}`} value={`${fmt(ev.recall * 100)}%`} />
          <Stat label="MRR" value={fmt(ev.mrr, 2)} />
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <tbody>{ev.rows.map((r) => <tr key={r.q}><td>{r.q}</td><td className={r.rank === 1 ? 'pass' : r.rank > 0 && r.rank <= k ? 'warn-t' : 'fail'}>{r.rank > 0 ? `posição ${r.rank}` : 'não achou'}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <LiveRun
        label={`responder com o Claude usando os ${Math.min(k, res.length)} primeiros trechos`}
        build={() => [{ role: 'user', content: ragPrompt(q, res.slice(0, k).map((r) => DOCS.find((x) => x.id === r.id)!)) }]}
      />
      <p className="lab-note muted">Ao vivo, o Claude recebe só os k primeiros trechos desta busca. Mude o modo ou o k e veja a resposta mudar com o que foi recuperado.</p>
    </Frame>
  );
}
