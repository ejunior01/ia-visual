/**
 * Lógica dos laboratórios de harness e Claude Code.
 *
 * Fontes (lidas em 2026-12):
 * - Permissões: https://code.claude.com/docs/en/permissions
 * - Hooks: https://code.claude.com/docs/en/hooks
 * - CLAUDE.md: https://code.claude.com/docs/en/memory
 * - Harness longo: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
 *
 * Tudo aqui é uma simplificação didática. Onde a documentação não diz algo, o simulador não finge saber:
 * os modos "auto", "plan" e "bypassPermissions" ficam só no texto da aula.
 */

// ---------------------------------------------------------------- permissões

export type PermMode = 'default' | 'acceptEdits' | 'dontAsk';
export type Outcome = 'allow' | 'ask' | 'deny';
export interface ToolCall { tool: string; arg?: string }
export interface Rules { allow: string[]; ask: string[]; deny: string[] }
export interface Verdict { outcome: Outcome; rule?: string; list?: keyof Rules; why: string }

export function parseRule(r: string): { tool: string; spec?: string } | null {
  const t = r.trim();
  if (!t) return null;
  const m = /^([A-Za-z_][\w*-]*)(?:\((.*)\))?$/.exec(t);
  if (!m) return null;
  return { tool: m[1], spec: m[2] };
}

const esc = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

/** Bash: `*` casa qualquer texto, inclusive espaços; ` *` no fim também casa o comando sozinho; `:*` no fim equivale a ` *`. */
export function bashMatches(spec: string, cmd: string) {
  let p = spec.trim();
  if (p.endsWith(':*')) p = `${p.slice(0, -2)} *`;
  if (p === '*') return true;
  if (p.endsWith(' *') && cmd.trim() === p.slice(0, -2)) return true;
  const re = new RegExp(`^${p.split('*').map(esc).join('.*')}$`);
  return re.test(cmd.trim());
}

/** Caminhos no estilo gitignore, simplificado: `./x` é relativo à pasta atual, `**` atravessa pastas, `*` não. */
export function pathMatches(spec: string, path: string) {
  const norm = (s: string) => s.trim().replace(/^\.\//, '');
  const p = norm(spec);
  const f = norm(path);
  const re = new RegExp(`^${p.split('**').map((part) => part.split('*').map(esc).join('[^/]*')).join('.*')}$`);
  return re.test(f);
}

export function ruleMatches(rule: string, call: ToolCall) {
  const r = parseRule(rule);
  if (!r) return false;
  if (r.tool.startsWith('mcp__')) {
    if (r.spec !== undefined) return false; // regras mcp__ com parênteses são ignoradas
    return new RegExp(`^${r.tool.split('*').map(esc).join('.*')}$`).test(call.tool);
  }
  if (r.tool !== call.tool) return false;
  if (r.spec === undefined || r.spec === '*') return true;
  if (call.tool === 'Bash') return bashMatches(r.spec, call.arg ?? '');
  if (call.tool === 'Read' || call.tool === 'Edit') return pathMatches(r.spec, call.arg ?? '');
  if (call.tool === 'WebFetch') {
    const d = /^domain:(.+)$/.exec(r.spec);
    return !!d && d[1] === (call.arg ?? '');
  }
  return r.spec === call.arg;
}

const READ_ONLY = ['Read', 'Grep', 'Glob'];
const ACCEPT_EDITS_BASH = /^(mkdir|touch|mv|cp)(\s|$)/;

/** Ordem da documentação: deny, depois ask, depois allow; a primeira que casar decide. Sem regra, vale o modo. */
export function evaluate(rules: Rules, mode: PermMode, call: ToolCall): Verdict {
  for (const list of ['deny', 'ask', 'allow'] as const) {
    const hit = rules[list].find((r) => ruleMatches(r, call));
    if (!hit) continue;
    if (list === 'ask' && mode === 'dontAsk') return { outcome: 'deny', rule: hit, list, why: `regra ask "${hit}", mas dontAsk nega tudo que pediria aprovação` };
    return { outcome: list, rule: hit, list, why: `regra ${list} "${hit}"` };
  }
  let outcome: Outcome = 'ask';
  let why = 'nenhuma regra: o modo pede aprovação';
  if (READ_ONLY.includes(call.tool)) {
    outcome = 'allow';
    why = 'nenhuma regra: leitura não pede aprovação';
  } else if (mode === 'acceptEdits' && (call.tool === 'Edit' || (call.tool === 'Bash' && ACCEPT_EDITS_BASH.test(call.arg ?? '')))) {
    outcome = 'allow';
    why = 'nenhuma regra: acceptEdits aceita edições e mkdir/touch/mv/cp';
  }
  if (outcome === 'ask' && mode === 'dontAsk') return { outcome: 'deny', why: 'nenhuma regra: dontAsk nega o que pediria aprovação' };
  return { outcome, why };
}

export const PERM_CALLS: (ToolCall & { want: Outcome; note: string })[] = [
  { tool: 'Bash', arg: 'npm test', want: 'allow', note: 'roda o tempo todo' },
  { tool: 'Bash', arg: 'npm run lint', want: 'allow', note: 'roda o tempo todo' },
  { tool: 'Bash', arg: 'git diff HEAD', want: 'allow', note: 'só leitura' },
  { tool: 'Bash', arg: 'git log --oneline -20', want: 'allow', note: 'só leitura' },
  { tool: 'Bash', arg: 'git push origin main', want: 'ask', note: 'sai da máquina: alguém olha antes' },
  { tool: 'Bash', arg: 'rm -rf dist', want: 'deny', note: 'apagar, nunca' },
  { tool: 'Read', arg: './.env', want: 'deny', note: 'segredos' },
  { tool: 'Read', arg: './.env.production', want: 'deny', note: 'segredos' },
  { tool: 'Read', arg: './src/pedido.ts', want: 'allow', note: 'código normal' },
  { tool: 'Edit', arg: './src/pedido.ts', want: 'ask', note: 'revisar cada edição' },
  { tool: 'WebFetch', arg: 'learn.microsoft.com', want: 'allow', note: 'documentação confiável' },
  { tool: 'WebFetch', arg: 'pastebin.com', want: 'ask', note: 'site qualquer' },
];

export const PERM_START: Rules = { allow: ['Bash(git *)'], ask: [], deny: [] };

export const PERM_SOLUTION: Rules = {
  allow: ['Bash(npm test)', 'Bash(npm run lint)', 'Bash(git *)', 'WebFetch(domain:learn.microsoft.com)'],
  ask: ['Bash(git push *)'],
  deny: ['Bash(rm *)', 'Read(./.env)', 'Read(./.env.*)'],
};

export const fmtCall = (c: ToolCall) => `${c.tool}(${c.arg ?? ''})`;

// ---------------------------------------------------------------- hooks

export type PreHook = 'nenhum' | 'exit1' | 'exit2' | 'json';
export interface HookCfg { pre: PreHook; post: boolean; stop: boolean }
export interface HookEvent { kind: 'claude' | 'hook' | 'tool' | 'block' | 'warn' | 'end'; label: string; text: string }
export interface HookRun { events: HookEvent[]; rmBlocked: boolean; formatted: boolean; typeErrors: number; fixedByStop: boolean }

/**
 * Um turno do Claude: edita um arquivo (deixando um erro de tipo), tenta `rm -rf build/` e tenta encerrar.
 * Semântica da documentação de hooks: no PreToolUse, exit 2 bloqueia e o stderr vira o motivo; outro código
 * diferente de 0 é erro que NÃO bloqueia; exit 0 com JSON permissionDecision "deny" bloqueia. PostToolUse
 * roda depois da ferramenta e não a desfaz. No Stop, exit 2 impede o Claude de parar.
 */
export function runHooks(cfg: HookCfg): HookRun {
  const ev: HookEvent[] = [];
  let formatted = false;
  let typeErrors = 0;
  let fixedByStop = false;

  ev.push({ kind: 'claude', label: 'Claude', text: 'Edit src/pedido.ts: adiciona o campo desconto (com um erro de tipo que ele não percebeu).' });
  ev.push({ kind: 'tool', label: 'ferramenta', text: 'Edit aplicado.' });
  typeErrors = 1;
  if (cfg.post) {
    ev.push({ kind: 'hook', label: 'PostToolUse · Edit|Write', text: 'npx prettier --write src/pedido.ts → arquivo formatado. (Não pode bloquear: a edição já aconteceu.)' });
    formatted = true;
  }

  ev.push({ kind: 'claude', label: 'Claude', text: 'Bash: rm -rf build/ (para "limpar antes do build").' });
  let rmBlocked = false;
  if (cfg.pre === 'exit2') {
    ev.push({ kind: 'block', label: 'PreToolUse · Bash · if Bash(rm *)', text: 'stderr: "Bloqueado: rm não é permitido" e exit 2 → a chamada não roda; o Claude lê o motivo.' });
    rmBlocked = true;
  } else if (cfg.pre === 'json') {
    ev.push({ kind: 'block', label: 'PreToolUse · Bash · if Bash(rm *)', text: 'exit 0 com {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",…}} → bloqueado.' });
    rmBlocked = true;
  } else if (cfg.pre === 'exit1') {
    ev.push({ kind: 'warn', label: 'PreToolUse · Bash · if Bash(rm *)', text: 'exit 1 sem JSON → erro que NÃO bloqueia. A ação segue.' });
  }
  if (!rmBlocked) ev.push({ kind: 'warn', label: 'ferramenta', text: 'rm -rf build/ executado. (Sem hook, valeriam as regras e o modo de permissão.)' });

  ev.push({ kind: 'claude', label: 'Claude', text: 'Pronto! Terminei.' });
  if (cfg.stop) {
    ev.push({ kind: 'block', label: 'Stop', text: 'pnpm tsc --noEmit 1>&2 || exit 2 → 1 erro de tipo; exit 2 impede o Claude de parar e o erro volta para ele.' });
    ev.push({ kind: 'claude', label: 'Claude', text: 'Lê o erro do tsc, corrige src/pedido.ts.' });
    ev.push({ kind: 'tool', label: 'ferramenta', text: 'Edit aplicado.' });
    if (cfg.post) ev.push({ kind: 'hook', label: 'PostToolUse · Edit|Write', text: 'prettier de novo.' });
    ev.push({ kind: 'hook', label: 'Stop', text: 'tsc passa → exit 0; o turno termina.' });
    typeErrors = 0;
    fixedByStop = true;
  }
  ev.push({ kind: 'end', label: 'fim do turno', text: typeErrors ? 'Terminou com 1 erro de tipo no código.' : 'Terminou com o código compilando.' });
  return { events: ev, rmBlocked, formatted, typeErrors, fixedByStop };
}

// ---------------------------------------------------------------- harness para tarefas longas

export interface HarnessCfg {
  /** feature_list.json com todas as funcionalidades marcadas como falhando. */
  featureList: boolean;
  /** claude-progress.txt + commits no git ao fim de cada funcionalidade. */
  progress: boolean;
  /** init.sh que sobe o servidor de desenvolvimento. */
  init: boolean;
  /** Uma funcionalidade por vez, em vez de tentar o app inteiro de uma vez. */
  incremental: boolean;
  /** Testar ponta a ponta no navegador, como um usuário, antes de marcar como passando. */
  e2e: boolean;
}

export const FEATURES = [
  'Botão "nova conversa" cria uma conversa vazia',
  'Enviar mensagem e ver a resposta',
  'Resposta aparece em streaming',
  'Lista de conversas na lateral',
  'Renomear conversa',
  'Apagar conversa',
  'Busca nas conversas',
  'Markdown e blocos de código',
  'Copiar bloco de código',
  'Anexar arquivo',
  'Tema claro e escuro',
  'Atalhos de teclado',
];

/** Funcionalidades com um bug que só aparece usando o app de ponta a ponta. */
export const E2E_BUGS = new Set([2, 5, 8, 11]);

export const H = { budget: 10, maxSessions: 10, implement: 3, test: 1, fix: 1, declareAt: 6 };

export interface SessionLog { n: number; lines: string[]; done: number }
export interface HarnessRun {
  sessions: SessionLog[];
  working: number;
  markedDone: number;
  hidden: number;
  half: number;
  declaredEarly: boolean;
  finished: boolean;
}

/**
 * Simulação determinística dos modos de falha que o artigo descreve. Os custos (unidades de contexto) são
 * ilustrativos; o que vem do artigo é a lista de falhas e a correção de cada uma.
 */
export function simulateHarness(cfg: HarnessCfg): HarnessRun {
  const state = FEATURES.map(() => ({ done: false, bug: false }));
  const sessions: SessionLog[] = [];
  let pendingHalf = false;
  let declaredEarly = false;
  let half = 0;

  for (let n = 1; n <= H.maxSessions; n++) {
    const lines: string[] = [];
    let budget = H.budget;
    if (n === 1) {
      const made = [cfg.featureList && 'feature_list.json', cfg.init && 'init.sh', cfg.progress && 'claude-progress.txt + commit inicial'].filter(Boolean) as string[];
      if (made.length) {
        budget -= made.length;
        lines.push(`agente inicializador cria: ${made.join(', ')}`);
      }
    } else {
      budget -= 1;
      if (cfg.progress) lines.push('pwd, lê claude-progress.txt e git log');
      else {
        budget -= 3;
        lines.push('sem notas nem histórico: relê o código para adivinhar o que já foi feito (−3)');
      }
    }
    if (!cfg.init) {
      budget -= 2;
      lines.push(n === 1 ? 'descobre como subir o app (−2)' : 'descobre de novo como subir o app (−2)');
    } else if (n > 1) lines.push('roda init.sh e um teste básico');
    if (pendingHalf) {
      const c = cfg.progress ? 1 : 3;
      budget -= c;
      lines.push(cfg.progress ? 'acha a funcionalidade pela metade no git e reverte (−1)' : 'acha código pela metade e sem registro; tenta entender (−3)');
      pendingHalf = false;
    }

    const doneCount = state.filter((s) => s.done).length;
    if (!cfg.featureList && n > 1 && doneCount >= H.declareAt) {
      lines.push(`vê ${doneCount} funcionalidades rodando e declara o trabalho concluído`);
      declaredEarly = true;
      sessions.push({ n, lines, done: doneCount });
      break;
    }

    let did = 0;
    while (true) {
      const i = state.findIndex((s) => !s.done);
      if (i < 0) break;
      if (cfg.incremental) {
        const need = H.implement + (cfg.e2e ? H.test + (E2E_BUGS.has(i) ? H.fix : 0) : 0);
        if (budget < need) break;
        budget -= need;
        state[i].done = true;
        if (cfg.e2e && E2E_BUGS.has(i)) lines.push(`F${i + 1}: teste no navegador acha um bug; corrige e marca passes: true`);
        else if (!cfg.e2e && E2E_BUGS.has(i)) state[i].bug = true;
        did++;
      } else {
        if (budget >= H.implement) {
          budget -= H.implement;
          state[i].done = true;
          if (E2E_BUGS.has(i)) state[i].bug = true;
          did++;
          continue;
        }
        if (budget > 0) {
          pendingHalf = true;
          half++;
          lines.push(`começa F${i + 1} e o contexto acaba no meio: fica pela metade${cfg.progress ? '' : ', sem registro'}`);
        }
        break;
      }
    }
    if (!cfg.incremental && did) lines.push(`tenta fazer tudo de uma vez: ${did} funcionalidades escritas, nenhuma testada`);
    else if (did) lines.push(`${did} funcionalidade${did > 1 ? 's' : ''} implementada${did > 1 ? 's' : ''}${cfg.e2e ? ' e testada' + (did > 1 ? 's' : '') + ' no navegador' : ' (teste de unidade e curl passam)'}`);
    if (did && cfg.progress) lines.push('commit no git e atualização do claude-progress.txt');
    const total = state.filter((s) => s.done).length;
    sessions.push({ n, lines, done: total });
    if (total === FEATURES.length) break;
  }

  const markedDone = state.filter((s) => s.done).length;
  const hidden = state.filter((s) => s.done && s.bug).length;
  return {
    sessions,
    working: markedDone - hidden,
    markedDone,
    hidden,
    half,
    declaredEarly,
    finished: markedDone === FEATURES.length,
  };
}

// ---------------------------------------------------------------- CLAUDE.md

export interface MemFile { path: string; scope: string; text: string; imports?: string[]; dir?: string; paths?: string }

export const MEM_FILES: MemFile[] = [
  { path: '/etc/claude-code/CLAUDE.md', scope: 'política gerenciada (Linux)', text: 'Nunca commitar segredos. Toda mudança passa por PR.' },
  { path: '~/.claude/CLAUDE.md', scope: 'usuário', text: 'Responda em português. Prefiro diffs pequenos.' },
  { path: '/repo/CLAUDE.md', scope: 'projeto', text: 'Monorepo: api/ (.NET) e web/ (React). Rode `npm test` antes de commitar.\nArquitetura: @docs/arquitetura.md', imports: ['/repo/docs/arquitetura.md'] },
  { path: '/repo/CLAUDE.local.md', scope: 'local (fora do git)', text: 'Meu Postgres local está na porta 5433.' },
  { path: '/repo/docs/arquitetura.md', scope: 'importado', text: 'Pedidos passam por api/Pedidos; o front só fala com a API via /api.\nConvenções: @docs/convencoes.md', imports: ['/repo/docs/convencoes.md'] },
  { path: '/repo/docs/convencoes.md', scope: 'importado', text: 'Nomes de branch: feat/…, fix/…' },
  { path: '/repo/api/CLAUDE.md', scope: 'subpasta', dir: '/repo/api/', text: 'Rode `dotnet test` em api/. Use records para DTOs.' },
  { path: '/repo/web/CLAUDE.md', scope: 'subpasta', dir: '/repo/web/', text: 'Componentes funcionais; estado de servidor com TanStack Query.' },
  { path: '/repo/.claude/rules/testes-web.md', scope: 'regra por caminho', paths: 'web/**/*.test.tsx', text: 'Testes com Testing Library; nada de snapshot.' },
  { path: '/repo/.claude/rules/estilo.md', scope: 'regra sem paths', text: 'Indentação de 2 espaços.' },
];

export const MEM_TOUCH = ['/repo/api/Pedidos/PedidoService.cs', '/repo/web/src/App.tsx', '/repo/web/src/Pedido.test.tsx', '/repo/README.md'];

export interface Loaded { path: string; when: 'início' | 'sob demanda'; why: string }

/** Ordem da documentação: da raiz até a pasta de trabalho; CLAUDE.local.md depois do CLAUDE.md da mesma pasta; imports até 4 saltos. */
export function loadMemory(touched: string[], opts: { local: boolean; maxHops?: number } = { local: true }): Loaded[] {
  const out: Loaded[] = [];
  const byPath = new Map(MEM_FILES.map((f) => [f.path, f]));
  const add = (path: string, when: Loaded['when'], why: string, hop = 0) => {
    if (out.some((l) => l.path === path)) return;
    out.push({ path, when, why });
    const f = byPath.get(path);
    if (hop >= (opts.maxHops ?? 4)) return;
    for (const imp of f?.imports ?? []) add(imp, when, `importado por ${path.replace('/repo/', '')} (salto ${hop + 1})`, hop + 1);
  };
  add('/etc/claude-code/CLAUDE.md', 'início', 'política gerenciada');
  add('~/.claude/CLAUDE.md', 'início', 'memória do usuário');
  add('/repo/CLAUDE.md', 'início', 'pasta de trabalho (/repo)');
  if (opts.local) add('/repo/CLAUDE.local.md', 'início', 'mesma pasta, depois do CLAUDE.md');
  add('/repo/.claude/rules/estilo.md', 'início', 'regra sem paths: carrega no início');
  for (const t of touched) {
    for (const f of MEM_FILES) {
      if (f.dir && t.startsWith(f.dir)) add(f.path, 'sob demanda', `Claude mexeu em ${t.replace('/repo/', '')}`);
      if (f.paths && pathMatches(f.paths, t.replace('/repo/', ''))) add(f.path, 'sob demanda', `casa paths: ${f.paths}`);
    }
  }
  return out;
}
