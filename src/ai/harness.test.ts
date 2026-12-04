import { bashMatches, evaluate, loadMemory, PERM_CALLS, PERM_SOLUTION, PERM_START, ruleMatches, runHooks, simulateHarness, type HarnessCfg } from './harness';

describe('permissões (documentação do Claude Code)', () => {
  it('curingas do Bash', () => {
    expect(bashMatches('git log *', 'git log --oneline')).toBe(true);
    expect(bashMatches('git log *', 'git push')).toBe(false);
    expect(bashMatches('ls *', 'ls')).toBe(true); // " *" no fim também casa o comando sozinho
    expect(bashMatches('ls*', 'lsof')).toBe(true);
    expect(bashMatches('ls:*', 'ls -la')).toBe(true);
    expect(bashMatches('npm run build', 'npm run build -- --watch')).toBe(false);
  });
  it('MCP, domínio e caminhos', () => {
    expect(ruleMatches('mcp__github__*', { tool: 'mcp__github__get_issue' })).toBe(true);
    expect(ruleMatches('mcp__github__*', { tool: 'mcp__slack__post' })).toBe(false);
    expect(ruleMatches('WebFetch(domain:example.com)', { tool: 'WebFetch', arg: 'example.com' })).toBe(true);
    expect(ruleMatches('Read(./.env.*)', { tool: 'Read', arg: './.env.local' })).toBe(true);
    expect(ruleMatches('Read(./.env)', { tool: 'Read', arg: './.env.local' })).toBe(false);
  });
  it('deny, depois ask, depois allow; a especificidade não muda a ordem', () => {
    const r = { allow: ['Bash(git push origin main)'], ask: [], deny: ['Bash(git *)'] };
    expect(evaluate(r, 'default', { tool: 'Bash', arg: 'git push origin main' }).outcome).toBe('deny');
    const r2 = { allow: ['Bash(git *)'], ask: ['Bash(git push *)'], deny: [] };
    expect(evaluate(r2, 'default', { tool: 'Bash', arg: 'git push origin main' }).outcome).toBe('ask');
    expect(evaluate(r2, 'dontAsk', { tool: 'Bash', arg: 'git push origin main' }).outcome).toBe('deny');
  });
  it('modos sem regra', () => {
    const none = { allow: [], ask: [], deny: [] };
    expect(evaluate(none, 'default', { tool: 'Read', arg: 'a.ts' }).outcome).toBe('allow');
    expect(evaluate(none, 'default', { tool: 'Edit', arg: 'a.ts' }).outcome).toBe('ask');
    expect(evaluate(none, 'acceptEdits', { tool: 'Edit', arg: 'a.ts' }).outcome).toBe('allow');
    expect(evaluate(none, 'acceptEdits', { tool: 'Bash', arg: 'mkdir x' }).outcome).toBe('allow');
    expect(evaluate(none, 'acceptEdits', { tool: 'Bash', arg: 'rm x' }).outcome).toBe('ask');
    expect(evaluate(none, 'dontAsk', { tool: 'Edit', arg: 'a.ts' }).outcome).toBe('deny');
  });
  it('o desafio começa errado e tem solução', () => {
    const ok = (r: typeof PERM_START) => PERM_CALLS.every((c) => evaluate(r, 'default', c).outcome === c.want);
    expect(ok(PERM_START)).toBe(false);
    expect(ok(PERM_SOLUTION)).toBe(true);
  });
});

describe('hooks', () => {
  it('exit 1 não bloqueia; exit 2 e JSON deny bloqueiam', () => {
    expect(runHooks({ pre: 'exit1', post: false, stop: false }).rmBlocked).toBe(false);
    expect(runHooks({ pre: 'exit2', post: false, stop: false }).rmBlocked).toBe(true);
    expect(runHooks({ pre: 'json', post: false, stop: false }).rmBlocked).toBe(true);
  });
  it('Stop com exit 2 faz o Claude corrigir antes de parar', () => {
    expect(runHooks({ pre: 'nenhum', post: false, stop: false }).typeErrors).toBe(1);
    expect(runHooks({ pre: 'nenhum', post: false, stop: true }).typeErrors).toBe(0);
  });
});

describe('harness para tarefas longas', () => {
  const all: HarnessCfg = { featureList: true, progress: true, init: true, incremental: true, e2e: true };
  it('com todas as peças, termina sem bugs escondidos em até 10 sessões', () => {
    const r = simulateHarness(all);
    expect(r.finished && r.hidden === 0 && !r.declaredEarly).toBe(true);
    expect(r.sessions.length).toBeLessThanOrEqual(10);
  });
  it('tirar qualquer peça reproduz um modo de falha do artigo', () => {
    for (const k of Object.keys(all) as (keyof HarnessCfg)[]) {
      const r = simulateHarness({ ...all, [k]: false });
      expect(r.finished && r.hidden === 0 && !r.declaredEarly, k).toBe(false);
    }
    expect(simulateHarness({ ...all, featureList: false }).declaredEarly).toBe(true);
    expect(simulateHarness({ ...all, e2e: false }).hidden).toBeGreaterThan(0);
    expect(simulateHarness({ ...all, incremental: false }).half).toBeGreaterThan(0);
  });
});

describe('CLAUDE.md', () => {
  it('ordem do mais amplo ao mais específico; local depois do projeto; subpastas sob demanda', () => {
    const l = loadMemory([], { local: true }).map((x) => x.path);
    expect(l.indexOf('/etc/claude-code/CLAUDE.md')).toBeLessThan(l.indexOf('~/.claude/CLAUDE.md'));
    expect(l.indexOf('/repo/CLAUDE.md')).toBeLessThan(l.indexOf('/repo/CLAUDE.local.md'));
    expect(l).not.toContain('/repo/api/CLAUDE.md');
    const t = loadMemory(['/repo/api/Pedidos/PedidoService.cs', '/repo/web/src/Pedido.test.tsx']).map((x) => x.path);
    expect(t).toContain('/repo/api/CLAUDE.md');
    expect(t).toContain('/repo/.claude/rules/testes-web.md');
    expect(loadMemory(['/repo/web/src/App.tsx']).map((x) => x.path)).not.toContain('/repo/.claude/rules/testes-web.md');
  });
});
