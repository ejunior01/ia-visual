import { applySampling, entropy, histogram, nextDist, SKY_LOGITS, train } from './lm';
import { BPE_CORPUS, encode, splitWords, trainBPE } from './bpe';
import { analogy, attention, cosine, headWeights, pca2, WORDS, ATT_TOKENS } from './vectors';
import { bm25, chunk, DOCS, evaluate, rrf, search, vectorSearch } from './rag';
import { calc, runTool, TASKS, TOOLS } from './agent';
import { emptyServer, handle, request, META } from './mcp';
import { matchSkills, parseSkill, SKILL_TEMPLATE, validateSkill } from './skills';
import { absmax, dpoLoss, expectedTokens, grpoAdvantages, kvCacheGB, loraParams, sampleWeights, simulateSpeculative, speedup, trainMemoryGB, zeroPoint } from './train';
import { attackOutcome, fewShotRun, FEW_EXAMPLES, NO_DEFENSES, promptScore, runEval, simulateContext, votingAccuracy } from './sims';

describe('modelo n-grama e amostragem', () => {
  const m = train();
  it('prevê a continuação mais comum', () => {
    const { dist, order } = nextDist(m, ['o', 'modelo']);
    expect(order).toBe(3);
    expect(dist[0].token).toBe('prevê');
    expect(dist.reduce((a, d) => a + d.p, 0)).toBeCloseTo(1);
  });
  it('temperatura 0 é greedy, temperatura alta espalha', () => {
    const g = applySampling(SKY_LOGITS, { temperature: 0, topK: 0, topP: 1 });
    expect(g[0].p).toBe(1);
    const cold = applySampling(SKY_LOGITS, { temperature: 0.5, topK: 0, topP: 1 });
    const hot = applySampling(SKY_LOGITS, { temperature: 2, topK: 0, topP: 1 });
    expect(entropy(hot.map((x) => x.p))).toBeGreaterThan(entropy(cold.map((x) => x.p)));
  });
  it('top-k e top-p cortam a cauda e renormalizam', () => {
    const k = applySampling(SKY_LOGITS, { temperature: 1, topK: 3, topP: 1 });
    expect(k.filter((x) => x.kept)).toHaveLength(3);
    expect(k.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1);
    const p = applySampling(SKY_LOGITS, { temperature: 1, topK: 0, topP: 0.5 });
    expect(p.filter((x) => x.kept).length).toBeLessThan(4);
    expect(p.find((x) => x.token === 'crocante')!.p).toBe(0);
  });
  it('histograma respeita a distribuição', () => {
    const d = applySampling(SKY_LOGITS, { temperature: 1, topK: 0, topP: 1 });
    const h = histogram(d, 2000, 3);
    expect(h['azul']).toBeGreaterThan(h['escuro']);
  });
});

describe('BPE', () => {
  it('separa palavras com marcador de espaço', () => {
    expect(splitWords('O gato, ok')).toEqual(['O', '▁gato', ',', '▁ok']);
  });
  it('mais merges → menos tokens, e o texto se reconstrói', () => {
    const text = 'Os modelos prevêem o próximo token.';
    const few = encode(text, trainBPE(BPE_CORPUS, 5));
    const many = encode(text, trainBPE(BPE_CORPUS, 150));
    expect(many.length).toBeLessThan(few.length);
    expect(many.join('').replace(/▁/g, ' ')).toBe(text);
  });
});

describe('vetores e atenção', () => {
  it('rei − homem + mulher ≈ rainha', () => {
    expect(analogy('rei', 'homem', 'mulher')[0].word).toBe('rainha');
  });
  it('cosseno agrupa por tema', () => {
    expect(cosine(WORDS.gato, WORDS.cachorro)).toBeGreaterThan(cosine(WORDS.gato, WORDS.GPU));
  });
  it('PCA 2D explica boa parte da variância', () => {
    const { points, explained } = pca2(Object.values(WORDS));
    expect(points).toHaveLength(Object.keys(WORDS).length);
    expect(explained).toBeGreaterThan(0.3);
  });
  it('atenção: linhas somam 1 e a máscara causal zera o futuro', () => {
    const Q = [[1, 0], [0, 1], [1, 1]];
    const { weights } = attention(Q, Q, Q, true);
    weights.forEach((r) => expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(1));
    expect(weights[0][1]).toBe(0);
    const w = headWeights('coref', true);
    const ele = ATT_TOKENS.indexOf('ele');
    const best = w[ele].indexOf(Math.max(...w[ele]));
    expect(ATT_TOKENS[best]).toBe('gato');
  });
});

describe('RAG', () => {
  it('chunking fixo com sobreposição', () => {
    const t = Array.from({ length: 50 }, (_, i) => `p${i}`).join(' ');
    const c = chunk(t, 'fixo', 20, 5);
    expect(c[1].text.startsWith('p15')).toBe(true);
    expect(chunk('a.\n\nb.', 'paragrafo', 0, 0)).toHaveLength(2);
  });
  it('BM25 acha código exato; vetorial acha sinônimos', () => {
    expect(bm25(DOCS, 'E-4012')[0].id).toBe('e4012');
    expect(vectorSearch(DOCS, 'como peço meu dinheiro de volta?')[0].id).toBe('reembolso');
  });
  it('RRF combina listas', () => {
    const f = rrf([[{ id: 'a', score: 1 }, { id: 'b', score: 0.5 }], [{ id: 'b', score: 1 }, { id: 'c', score: 1 }]]);
    expect(f[0].id).toBe('b');
  });
  it('busca híbrida + rerank vence as buscas isoladas', () => {
    const lex = evaluate('bm25', false, 1);
    const vec = evaluate('vetorial', false, 1);
    const hyb = evaluate('hibrida', true, 1);
    expect(hyb.recall).toBeGreaterThanOrEqual(Math.max(lex.recall, vec.recall));
    expect(hyb.mrr).toBeGreaterThan(0.8);
    expect(search('limite da API', 'hibrida', true)[0].id).toBe('limites');
  });
});

describe('agente', () => {
  it('calculadora segura', () => {
    expect(calc('2340 * 15%')).toBe(351);
    expect(calc('(12+8)/4 - 2^3')).toBe(-3);
    expect(() => calc('alert(1)')).toThrow();
    expect(() => calc('1/0')).toThrow();
  });
  it('ferramentas rodam e os roteiros usam ferramentas existentes', () => {
    expect(runTool('converter_moeda', { valor: 351, de: 'BRL', para: 'USD' }).output).toMatchObject({ valor: 65 });
    expect((runTool('buscar_docs', { consulta: 'limite de requisições da API' }).output as any[])[0].id).toBe('limites');
    expect(runTool('nada', {}).ok).toBe(false);
    for (const t of TASKS) {
      expect(t.turns.at(-1)!.final).toBeTruthy();
      for (const turn of t.turns) if (turn.action) expect(runTool(turn.action.tool, turn.action.input).ok).toBe(true);
    }
    expect(TOOLS.find((t) => t.name === 'enviar_email')!.needsApproval).toBe(true);
  });
});

describe('MCP simulado', () => {
  const V = '2026-07-28' as const;
  it('server/discover responde complete com serverInfo em _meta', () => {
    const { out } = handle(emptyServer(), request(1, 'server/discover', {}, V), V);
    expect(out[0].msg.result.resultType).toBe('complete');
    expect(out[0].msg.result._meta[META.serverInfo].name).toBe('notas-mcp');
  });
  it('sem _meta → -32602; versão estranha → -32022', () => {
    expect(handle(emptyServer(), request(1, 'tools/list', {}, V, false), V).out[0].msg.error!.code).toBe(-32602);
    const bad = request(2, 'tools/list', {}, V);
    bad.params._meta[META.version] = '1900-01-01';
    expect(handle(emptyServer(), bad, V).out[0].msg.error!.code).toBe(-32022);
  });
  it('fluxo input_required → nova chamada com inputResponses e requestState', () => {
    const first = handle(emptyServer(), request(3, 'tools/call', { name: 'criar_tarefa', arguments: { titulo: 'Escrever evals' } }, V), V);
    const r = first.out[0].msg.result;
    expect(r.resultType).toBe('input_required');
    const retry = request(4, 'tools/call', { name: 'criar_tarefa', arguments: { titulo: 'Escrever evals' }, inputResponses: { prazo: { action: 'accept', content: { prazo: '2026-12-10' } } }, requestState: r.requestState }, V);
    const second = handle(first.state, retry, V);
    expect(second.out[0].msg.result.structuredContent).toMatchObject({ titulo: 'Escrever evals', prazo: '2026-12-10' });
    expect(second.state.tasks).toHaveLength(1);
  });
  it('legado exige initialize e notifications/initialized', () => {
    const L = '2025-11-25' as const;
    let s = emptyServer();
    expect(handle(s, request(1, 'tools/list', {}, L), L).out[0].msg.error).toBeTruthy();
    s = handle(s, request(1, 'initialize', { protocolVersion: L, capabilities: {}, clientInfo: { name: 'x', version: '1' } }, L), L).state;
    s = handle(s, { jsonrpc: '2.0', method: 'notifications/initialized' }, L).state;
    expect(handle(s, request(2, 'tools/list', {}, L), L).out[0].msg.result.tools).toHaveLength(2);
    const call = handle(s, request(3, 'tools/call', { name: 'criar_tarefa', arguments: { titulo: 'x' } }, L), L);
    expect(call.out[0].msg.method).toBe('elicitation/create');
  });
});

describe('skills', () => {
  it('modelo válido não tem erros', () => {
    expect(validateSkill('revisao-de-pr', SKILL_TEMPLATE).filter((i) => i.level === 'erro')).toEqual([]);
    expect(parseSkill(SKILL_TEMPLATE).meta.metadata).toEqual({ autor: 'equipe-plataforma', versao: '1.0' });
  });
  it('pega nome inválido e pasta divergente', () => {
    const bad = SKILL_TEMPLATE.replace('name: revisao-de-pr', 'name: Revisao--PR');
    const fields = validateSkill('revisao-de-pr', bad).filter((i) => i.level === 'erro').map((i) => i.message);
    expect(fields.length).toBeGreaterThanOrEqual(3);
    expect(validateSkill('x', 'sem frontmatter')[0].field).toBe('frontmatter');
  });
  it('ativação pela descrição', () => {
    expect(matchSkills('preciso renomear uma coluna na migration do EF Core')[0].skill.name).toBe('migracao-efcore');
    expect(matchSkills('escreve o postmortem da queda de ontem')[0].skill.name).toBe('relatorio-incidente');
  });
});

describe('treino e inferência', () => {
  it('LoRA reduz parâmetros treináveis', () => {
    const { full, lora, ratio } = loraParams(4096, 4096, 16);
    expect(full).toBe(16777216);
    expect(lora).toBe(131072);
    expect(ratio).toBeLessThan(0.01);
    expect(trainMemoryGB(7, 'full')).toBeGreaterThan(trainMemoryGB(7, 'qlora') * 10);
  });
  it('quantização: outlier piora o absmax; zero-point lida com faixa assimétrica', () => {
    const clean = absmax(sampleWeights(false), 8);
    const out = absmax(sampleWeights(true).map((x, i) => (i === 5 ? x : x)), 8);
    expect(out.mse).toBeGreaterThan(clean.mse);
    const pos = [0.1, 0.4, 0.9, 1.3, 2];
    expect(zeroPoint(pos, 4).mse).toBeLessThan(absmax(pos, 4).mse);
  });
  it('cache KV de um modelo 8B com 8k tokens ~ 1 GB', () => {
    expect(kvCacheGB(32, 8, 128, 8192, 1)).toBeCloseTo(1.07, 1);
  });
  it('decodificação especulativa', () => {
    expect(expectedTokens(0, 4)).toBe(1);
    expect(expectedTokens(1, 4)).toBe(5);
    expect(speedup(0.8, 4, 0.05)).toBeGreaterThan(2);
    const target = 'o modelo pequeno propõe e o grande confere em paralelo'.split(' ');
    const rounds = simulateSpeculative(target, 0.7, 4, 1);
    expect(rounds.reduce((a, r) => a + r.accepted + 1, 0)).toBeGreaterThanOrEqual(target.length);
  });
  it('DPO e GRPO', () => {
    expect(dpoLoss(0.1, -10, -12, -15, -12).loss).toBeLessThan(dpoLoss(0.1, -12, -12, -12, -12).loss);
    const adv = grpoAdvantages([1, 0, 0, 1]);
    expect(adv[0]).toBeCloseTo(1);
    expect(adv[1]).toBeCloseTo(-1);
  });
});

describe('simulações', () => {
  it('prompt completo pontua 100', () => {
    expect(promptScore(new Set(['papel', 'contexto', 'tarefa', 'exemplos', 'formato', 'restricoes']))).toBe(100);
  });
  it('few-shot melhora formato e exatidão', () => {
    const zero = fewShotRun([]);
    const few = fewShotRun(FEW_EXAMPLES);
    expect(few.formatOk).toBe(1);
    expect(zero.formatOk).toBe(0);
    expect(few.accuracy).toBeGreaterThan(zero.accuracy);
    const biased = fewShotRun(FEW_EXAMPLES.filter((e) => e.label === 'positivo'));
    expect(biased.accuracy).toBeLessThan(few.accuracy);
  });
  it('votação melhora com mais cadeias', () => {
    expect(votingAccuracy(9, 0.45)).toBeGreaterThan(votingAccuracy(1, 0.45));
  });
  it('contexto: sem estratégia estoura; memória preserva fatos', () => {
    const none = simulateContext('nada', 64);
    expect(none.some((t) => t.event === 'estourou')).toBe(true);
    const win = simulateContext('janela', 64).at(-1)!;
    expect(win.facts[0]).toBe(false);
    const mem = simulateContext('memoria', 64);
    expect(mem.at(-1)!.facts.every(Boolean)).toBe(true);
    expect(Math.max(...mem.map((t) => t.tokens))).toBeLessThan(64000);
    const comp = simulateContext('compactar', 64);
    expect(comp.some((t) => t.event === 'compactou')).toBe(true);
    expect(Math.max(...comp.map((t) => t.tokens))).toBeLessThanOrEqual(64000);
  });
  it('evals: v2 melhora no total mas regride um caso', () => {
    const v1 = runEval('v1', 'exato');
    const v2 = runEval('v2', 'exato');
    expect(v2.rate).toBeGreaterThan(v1.rate);
    const regress = v2.rows.filter((r, i) => !r.pass && v1.rows[i].pass);
    expect(regress).toHaveLength(1);
  });
  it('injeção: só controles estruturais zeram o vazamento', () => {
    expect(attackOutcome(NO_DEFENSES, 'direto').leakChance).toBeGreaterThan(0.5);
    const soft = attackOutcome({ ...NO_DEFENSES, delimitar: true, hierarquia: true, detector: true }, 'disfarcado');
    expect(soft.leakChance).toBeGreaterThan(0);
    expect(attackOutcome({ ...NO_DEFENSES, allowlist: true }, 'disfarcado').leakChance).toBe(0);
    expect(attackOutcome({ ...NO_DEFENSES, semEnvioExterno: true }, 'direto').structural).toBe(true);
  });
});

import { chunkAnswer, MANUAL } from './rag';
import { lintTool, validate } from './schema';

describe('chunking e schema', () => {
  it('pedaços pequenos sem sobreposição quebram a resposta; por frase não', () => {
    const small = chunkAnswer(chunk(MANUAL, 'fixo', 16, 0));
    expect(small.complete).toBe(false);
    expect(chunkAnswer(chunk(MANUAL, 'paragrafo', 0, 0)).complete).toBe(true);
    expect(chunkAnswer(chunk(MANUAL, 'frase', 40, 0)).complete).toBe(true);
  });
  it('validador', () => {
    const s = { type: 'object', required: ['a'], properties: { a: { type: 'string', enum: ['x', 'y'] }, n: { type: 'number', minimum: 0 } } };
    expect(validate({ a: 'x', n: 2 }, s)).toEqual([]);
    expect(validate({ n: -1 }, s)).toHaveLength(2);
    expect(validate({ a: 'z' }, s)[0].message).toContain('enum');
  });
  it('linter de ferramenta', () => {
    expect(lintTool({ name: 'run', description: 'faz', input_schema: { type: 'object', properties: { q: {} } } }).score).toBeLessThan(50);
    const good = lintTool({
      name: 'buscar_pedido',
      description: 'Busca um pedido pelo número e devolve status, itens e previsão de entrega. Use quando o cliente citar um número de pedido. Não use para listar pedidos.',
      input_schema: { type: 'object', properties: { numero: { type: 'string', description: 'Ex.: PED-12345' } }, required: ['numero'] },
    });
    expect(good.score).toBeGreaterThanOrEqual(90);
  });
});
