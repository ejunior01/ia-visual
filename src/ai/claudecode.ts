/**
 * Lógica dos laboratórios do Claude Code. Fontes (lidas em dezembro de 2026):
 * - CLI: https://code.claude.com/docs/en/cli-reference
 * - Atalhos e prefixos: https://code.claude.com/docs/en/interactive-mode
 * - Comandos: https://code.claude.com/docs/en/commands
 * - Checkpoints: https://code.claude.com/docs/en/checkpointing
 * - Cache de prompt: https://code.claude.com/docs/en/prompt-caching
 * - Qual extensão: https://code.claude.com/docs/en/features-overview ("Build your setup over time")
 */

// ---------------------------------------------------------------- terminal: qual comando?

export type CmdGroup = 'sessao' | 'contexto' | 'atalhos';

export interface CmdTask {
  id: string;
  group: CmdGroup;
  ask: string;
  /** Uma resposta aceita, mostrada quando o aluno pede. */
  answer: string;
  /** O que a documentação diz que acontece. */
  out: string;
  accept: RegExp[];
}

export const CMD_GROUPS: { id: CmdGroup; l: string }[] = [
  { id: 'sessao', l: 'sessões' },
  { id: 'contexto', l: 'contexto e desfazer' },
  { id: 'atalhos', l: 'atalhos e prefixos' },
];

export const CMD_TASKS: CmdTask[] = [
  { id: 's-continue', group: 'sessao', ask: 'Voltar à conversa mais recente desta pasta.', answer: 'claude -c', accept: [/^claude (-c|--continue)$/], out: '"Load the most recent conversation in the current directory."' },
  { id: 's-resume', group: 'sessao', ask: 'Retomar a sessão chamada auth-refactor.', answer: 'claude -r auth-refactor', accept: [/^claude (-r|--resume) "?auth-refactor"?$/, /^\/resume "?auth-refactor"?$/], out: 'Retoma pelo ID ou pelo nome. Sem argumento, -r abre um seletor de sessões.' },
  { id: 's-print', group: 'sessao', ask: 'Fazer uma pergunta sem abrir a interface, imprimir a resposta e sair (para um script).', answer: 'claude -p "explique esta função"', accept: [/^claude (-p|--print) .+/], out: '"Print response without interactive mode." Combina com pipe: cat logs.txt | claude -p "explain".' },
  { id: 's-adddir', group: 'sessao', ask: 'Começar a sessão com acesso também à pasta ../lib.', answer: 'claude --add-dir ../lib', accept: [/^claude --add-dir \.\.\/lib\/?$/, /^\/add-dir \.\.\/lib\/?$/], out: 'Dá acesso de leitura e edição à pasta, mas a maior parte da configuração em .claude/ dela não é carregada.' },
  { id: 's-worktree', group: 'sessao', ask: 'Abrir uma sessão isolada numa git worktree chamada feature-auth.', answer: 'claude --worktree feature-auth', accept: [/^claude (-w|--worktree) feature-auth$/], out: 'Cria a worktree em <repo>/.claude/worktrees/feature-auth: outra cópia, em outro branch, para sessões em paralelo não se atropelarem.' },

  { id: 'c-compact', group: 'contexto', ask: 'Liberar contexto resumindo a conversa, sem começar do zero.', answer: '/compact', accept: [/^\/compact( .+)?$/], out: '"Free up context by summarizing the conversation so far." Aceita instruções: /compact foque nos testes.' },
  { id: 'c-clear', group: 'contexto', ask: 'Começar uma conversa nova, com o contexto vazio.', answer: '/clear', accept: [/^\/clear( \S+)?$/], out: '"Start a new conversation with empty context." A anterior continua em /resume.' },
  { id: 'c-context', group: 'contexto', ask: 'Ver o que está ocupando a janela de contexto.', answer: '/context', accept: [/^\/context( all)?$/], out: '"Visualize current context usage as a colored grid", com sugestões para ferramentas e memória que ocupam muito.' },
  { id: 'c-usage', group: 'contexto', ask: 'Ver o custo da sessão e os limites do plano.', answer: '/usage', accept: [/^\/(usage|cost)$/], out: '"Show session cost, plan usage limits, and activity stats." /cost é um alias.' },
  { id: 'c-rewind', group: 'contexto', ask: 'Desfazer as edições do Claude voltando a um ponto anterior da sessão.', answer: '/rewind', accept: [/^\/(rewind|undo|checkpoint)$/, /^esc ?\+? ?esc$/], out: 'Abre o menu de rewind: restaurar código, conversa ou os dois, ou resumir a partir de um ponto. Esc duas vezes com o prompt vazio faz o mesmo.' },
  { id: 'c-init', group: 'contexto', ask: 'Gerar um CLAUDE.md inicial para o projeto.', answer: '/init', accept: [/^\/init$/], out: '"Initialize project with a CLAUDE.md guide."' },

  { id: 'a-bang', group: 'atalhos', ask: 'Rodar npm test direto, sem passar pelo Claude, e deixar a saída no contexto.', answer: '! npm test', accept: [/^! ?npm test$/], out: 'Modo shell: "Adds the command and its output to the conversation context" e não precisa da aprovação do Claude.' },
  { id: 'a-plan', group: 'atalhos', ask: 'Entrar no plan mode antes de deixar o Claude editar.', answer: 'Shift+Tab', accept: [/^shift ?\+ ?tab$/, /^\/plan( .+)?$/, /^claude --permission-mode plan$/], out: 'Shift+Tab alterna os modos de permissão; /plan entra no plan mode direto do prompt.' },
  { id: 'a-at', group: 'atalhos', ask: 'Mencionar o arquivo src/app.ts no seu pedido.', answer: '@src/app.ts', accept: [/^@\.?\/?src\/app\.ts\b/], out: '@ abre o autocompletar de caminhos de arquivo.' },
  { id: 'a-esc', group: 'atalhos', ask: 'Interromper o Claude no meio de uma resposta para corrigir o rumo.', answer: 'Esc', accept: [/^esc$/], out: '"Stop the current response or tool call mid-turn so you can redirect. Claude keeps the work done so far."' },
  { id: 'a-ctrlr', group: 'atalhos', ask: 'Procurar no histórico um pedido que você digitou antes.', answer: 'Ctrl+R', accept: [/^ctrl ?\+ ?r$/], out: '"Reverse search command history."' },
  { id: 'a-newline', group: 'atalhos', ask: 'Quebrar a linha no prompt sem enviar a mensagem, em qualquer terminal.', answer: '\\ + Enter', accept: [/^\\ ?(\+ ?)?(enter)?$/, /^ctrl ?\+ ?j$/], out: '\\ seguido de Enter funciona em todos os terminais; Ctrl+J também, sem configuração.' },
];

const norm = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Aceita a resposta? Atalhos de teclado são comparados sem diferenciar maiúsculas. */
export function checkCmd(task: CmdTask, input: string): boolean {
  const a = norm(input);
  return task.accept.some((re) => re.test(a) || re.test(a.toLowerCase()));
}

// ---------------------------------------------------------------- cache de prompt

/**
 * Camadas da requisição, na ordem em que o Claude Code as envia (tabela "How the cache is organized"):
 * system prompt (instruções e ferramentas), contexto do projeto (CLAUDE.md, memória) e conversa.
 * O cache casa o prefixo exato: mudou algo no começo, tudo depois é reprocessado.
 * Os tamanhos são um exemplo nosso; o comportamento de cada ação é o da documentação.
 */
export const CACHE_SIZE = { system: 18000, project: 4000, turn: 3000 };

export type CacheAction = 'turno' | 'claudemd' | 'modo' | 'skill' | 'mcp' | 'modelo' | 'compact' | 'clear' | 'pausa';

export const CACHE_ACTIONS: { id: CacheAction; l: string; keeps: boolean; doc: string }[] = [
  { id: 'turno', l: 'mandar uma mensagem', keeps: true, doc: 'O conteúdo novo vai no fim; o prefixo inteiro vem do cache.' },
  { id: 'claudemd', l: 'editar o CLAUDE.md', keeps: true, doc: 'O Claude Code lê o arquivo no início e o guarda na memória: o prefixo não muda. A edição só entra depois de /clear, /compact ou reiniciar.' },
  { id: 'modo', l: 'trocar o modo (Shift+Tab)', keeps: true, doc: 'Trocar o modo de permissão está na lista de ações que mantêm o cache.' },
  { id: 'skill', l: 'invocar uma skill', keeps: true, doc: 'As instruções da skill entram como mensagens da conversa, no fim: o prefixo fica intacto.' },
  { id: 'mcp', l: 'conectar um servidor MCP', keeps: true, doc: 'Com tool search (o padrão), a lista de ferramentas da primeira requisição vale para a conversa toda; as novas entram como definições adiadas.' },
  { id: 'modelo', l: 'trocar de modelo (/model)', keeps: false, doc: '"Each model has its own cache." A próxima requisição relê a conversa inteira sem acerto de cache.' },
  { id: 'compact', l: '/compact', keeps: false, doc: 'A conversa vira um resumo; o contexto do projeto é recarregado. O system prompt continua vindo do cache.' },
  { id: 'clear', l: '/clear', keeps: false, doc: 'Conversa nova e contexto do projeto recarregado; o system prompt continua igual.' },
  { id: 'pausa', l: 'pausa maior que o TTL', keeps: false, doc: 'O cache expira depois de um tempo parado (TTL de 5 minutos ou de 1 hora). A volta reprocessa tudo.' },
];

export interface CacheReq { action: CacheAction | 'inicio'; cached: number; fresh: number; full: boolean }
export interface CacheState { reqs: CacheReq[]; conv: number; used: CacheAction[] }

export function cacheStart(): CacheState {
  const total = CACHE_SIZE.system + CACHE_SIZE.project + CACHE_SIZE.turn;
  return { reqs: [{ action: 'inicio', cached: 0, fresh: total, full: true }], conv: CACHE_SIZE.turn, used: [] };
}

export function cacheStep(st: CacheState, a: CacheAction): CacheState {
  const { system, project, turn } = CACHE_SIZE;
  const prefix = system + project + st.conv;
  let req: CacheReq;
  let conv = st.conv + turn;
  switch (a) {
    case 'modelo':
    case 'pausa':
      req = { action: a, cached: 0, fresh: prefix + turn, full: true };
      break;
    case 'compact': {
      // o resumo (exemplo nosso: 1/4 da conversa, mínimo de uma troca) substitui o histórico
      const summary = Math.max(turn, Math.round(st.conv / 4 / 500) * 500);
      conv = summary + turn;
      req = { action: a, cached: system, fresh: project + conv, full: false };
      break;
    }
    case 'clear':
      conv = turn;
      req = { action: a, cached: system, fresh: project + turn, full: false };
      break;
    default:
      req = { action: a, cached: prefix, fresh: turn, full: false };
  }
  return { reqs: [...st.reqs, req], conv, used: st.used.includes(a) ? st.used : [...st.used, a] };
}

export function cacheStats(st: CacheState) {
  const cached = st.reqs.reduce((n, r) => n + r.cached, 0);
  const total = st.reqs.reduce((n, r) => n + r.cached + r.fresh, 0);
  return {
    requests: st.reqs.length,
    fromCache: total ? cached / total : 0,
    /** Reconstruções completas depois da primeira requisição (que sempre escreve o cache). */
    fullRebuilds: st.reqs.slice(1).filter((r) => r.full).length,
  };
}

// ---------------------------------------------------------------- qual extensão?

export type ExtKind = 'claudemd' | 'style' | 'skill' | 'mcp' | 'lsp' | 'subagent' | 'hook' | 'plugin';

export const EXT_KINDS: { id: ExtKind; l: string }[] = [
  { id: 'claudemd', l: 'CLAUDE.md' },
  { id: 'style', l: 'output style' },
  { id: 'skill', l: 'skill' },
  { id: 'mcp', l: 'servidor MCP' },
  { id: 'lsp', l: 'plugin de code intelligence' },
  { id: 'subagent', l: 'subagente' },
  { id: 'hook', l: 'hook' },
  { id: 'plugin', l: 'plugin' },
];

/** A tabela "Build your setup over time" da documentação, gatilho por gatilho. */
export const EXT_TRIGGERS: { id: string; t: string; ans: ExtKind }[] = [
  { id: 'twice', t: 'O Claude erra a mesma convenção ou comando duas vezes.', ans: 'claudemd' },
  { id: 'format', t: 'Você vive pedindo respostas mais curtas, mais explicadas ou sempre no mesmo formato.', ans: 'style' },
  { id: 'prompt', t: 'Você digita o mesmo prompt toda vez para começar uma tarefa.', ans: 'skill' },
  { id: 'playbook', t: 'Você cola o mesmo procedimento de vários passos no chat pela terceira vez.', ans: 'skill' },
  { id: 'browser', t: 'Você copia dados de uma aba do navegador que o Claude não vê.', ans: 'mcp' },
  { id: 'symbol', t: 'O Claude lê muitos arquivos para achar onde um símbolo é definido ou usado.', ans: 'lsp' },
  { id: 'flood', t: 'Uma tarefa paralela enche a conversa de saída que você não vai consultar de novo.', ans: 'subagent' },
  { id: 'always', t: 'Você quer que algo aconteça toda vez, sem precisar pedir.', ans: 'hook' },
  { id: 'repo2', t: 'Um segundo repositório precisa da mesma configuração.', ans: 'plugin' },
];
