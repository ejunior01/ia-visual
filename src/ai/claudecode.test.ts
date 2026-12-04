import { CACHE_ACTIONS, cacheStart, cacheStats, cacheStep, checkCmd, CMD_TASKS, EXT_KINDS, EXT_TRIGGERS, type CacheAction } from './claudecode';

describe('terminal do Claude Code', () => {
  it('a resposta mostrada de cada tarefa é aceita', () => {
    for (const t of CMD_TASKS) expect(checkCmd(t, t.answer), t.id).toBe(true);
  });

  it('variações documentadas também valem', () => {
    const by = (id: string) => CMD_TASKS.find((t) => t.id === id)!;
    expect(checkCmd(by('s-continue'), 'claude --continue')).toBe(true);
    expect(checkCmd(by('c-usage'), '/cost')).toBe(true);
    expect(checkCmd(by('c-rewind'), 'Esc Esc')).toBe(true);
    expect(checkCmd(by('a-plan'), '/plan corrigir o login')).toBe(true);
    expect(checkCmd(by('a-ctrlr'), 'ctrl+r')).toBe(true);
    expect(checkCmd(by('c-compact'), '/compact foque nos testes')).toBe(true);
  });

  it('respostas erradas não passam', () => {
    const by = (id: string) => CMD_TASKS.find((t) => t.id === id)!;
    expect(checkCmd(by('s-continue'), 'claude -r')).toBe(false);
    expect(checkCmd(by('c-clear'), '/compact')).toBe(false);
    expect(checkCmd(by('a-bang'), 'npm test')).toBe(false);
    expect(checkCmd(by('s-print'), 'claude -p')).toBe(false);
  });

  it('grupos com os tamanhos que os desafios pedem', () => {
    expect(CMD_TASKS.filter((t) => t.group === 'sessao')).toHaveLength(5);
    expect(CMD_TASKS.filter((t) => t.group === 'contexto')).toHaveLength(6);
    expect(CMD_TASKS.filter((t) => t.group === 'atalhos')).toHaveLength(6);
    expect(new Set(CMD_TASKS.map((t) => t.id)).size).toBe(CMD_TASKS.length);
  });
});

describe('cache de prompt', () => {
  const run = (acts: CacheAction[]) => acts.reduce(cacheStep, cacheStart());

  it('uma mensagem comum lê o prefixo inteiro do cache', () => {
    const st = run(['turno']);
    const r = st.reqs[1];
    expect(r.full).toBe(false);
    expect(r.fresh).toBe(3000);
  });

  it('trocar de modelo e pausar além do TTL reconstroem tudo; compact e clear mantêm o system prompt', () => {
    expect(cacheStats(run(['turno', 'modelo'])).fullRebuilds).toBe(1);
    expect(cacheStats(run(['pausa'])).fullRebuilds).toBe(1);
    const c = run(['turno', 'turno', 'compact']).reqs[3];
    expect(c.full).toBe(false);
    expect(c.cached).toBe(18000);
    expect(run(['clear']).reqs[1].cached).toBe(18000);
  });

  it('o desafio tem solução: 8 requisições, as quatro ações que mantêm o cache, nenhuma reconstrução', () => {
    const st = run(['turno', 'claudemd', 'modo', 'skill', 'mcp', 'turno', 'turno']);
    const s = cacheStats(st);
    expect(s.requests).toBe(8);
    expect(s.fullRebuilds).toBe(0);
    expect(s.fromCache).toBeGreaterThan(0.7);
    expect(CACHE_ACTIONS.filter((a) => a.keeps).map((a) => a.id)).toEqual(expect.arrayContaining(['claudemd', 'modo', 'skill', 'mcp']));
  });
});

describe('qual extensão', () => {
  it('9 gatilhos, todos com resposta entre as opções', () => {
    expect(EXT_TRIGGERS).toHaveLength(9);
    const ids = new Set(EXT_KINDS.map((k) => k.id));
    EXT_TRIGGERS.forEach((t) => expect(ids.has(t.ans)).toBe(true));
  });
});
