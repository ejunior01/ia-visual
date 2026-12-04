import type { Lesson, Step } from './types';

/**
 * Aulas do roadmap Claude Code do roadmap.sh (https://roadmap.sh/pdfs/roadmaps/claude-code.pdf),
 * escritas a partir da documentação oficial do Claude Code (code.claude.com/docs), lida em dezembro de 2026.
 * Citações literais ficam entre aspas, em inglês. Versões e números mudam: confira a documentação atual.
 */

export const L_CC_TERMINAL: Lesson = {
  id: 'claude-code-terminal',
  title: 'Claude Code no terminal: sessões, atalhos e comandos',
  summary: 'O laço agêntico, onde o Claude Code roda, como abrir e retomar sessões e os atalhos do dia a dia.',
  lab: { kind: 'ccterm' },
  refs: ['cc-how', 'cc-overview', 'cc-cli', 'cc-interactive', 'cc-commands', 'cc-checkpointing', 'roadmap-cc'],
  steps: [
    {
      title: 'Agente de código e o laço agêntico',
      text: `O roadmap Claude Code começa por dois termos. **Vibe coding**, segundo o roadmap, é desenvolver pedindo em linguagem natural a agentes e LLMs que gerem e iterem o código, em vez de escrevê-lo à mão, com foco na intenção, protótipos rápidos e "often [...] minimal manual code review". Um **agente de código** é o que escreve, testa e depura código de forma autônoma.

A documentação descreve o laço do Claude Code em três fases:

> "When you give Claude a task, it works through three phases: gather context, take action, and verify results."

As fases se misturam, e você também faz parte do laço: dá para interromper a qualquer momento e mudar o rumo. O laço tem duas peças, modelos que raciocinam e ferramentas que agem, e "Claude Code is the layer around the model that provides the tools and manages the context the model sees. This surrounding layer is what the term agentic harness refers to." É o mesmo conceito da primeira aula deste módulo.`,
      lab: null,
    },
    {
      title: 'Onde roda e como se paga',
      text: `**Interfaces**: terminal, app de desktop, extensões de IDE (VS Code e JetBrains), web em claude.ai/code, Remote Control e pipelines de CI/CD. "Each surface connects to the same underlying Claude Code engine", então os mesmos CLAUDE.md, configurações e servidores MCP valem em todas.

**Ambientes de execução**, pela documentação:

- **Local**: na sua máquina, o padrão, com acesso aos seus arquivos e ferramentas;
- **Cloud**: em VMs gerenciadas pela Anthropic (ou ambientes da sua organização), para delegar tarefas ou trabalhar em repositórios que você não tem localmente;
- **Remote Control**: roda na sua máquina, controlado pelo navegador ou pelo celular.

**Como pagar**: com uma assinatura do Claude (a documentação cita os planos Pro, Max, Ultra, Team e Enterprise, com limites de uso) ou com uma conta da Claude Console, cobrada pelo uso da API. O comando \`claude auth login --console\` entra com a Console "for API usage billing instead of a Claude subscription".`,
      lab: null,
    },
    {
      title: 'Sessões pela linha de comando',
      text: `Os comandos de abertura, da referência da CLI:

- \`claude\`: sessão interativa;
- \`claude "explique este projeto"\`: sessão interativa já com o primeiro pedido;
- \`claude -p "..."\`: responde e sai, sem interface (para scripts e CI; é o modo headless);
- \`claude -c\`: continua a conversa mais recente desta pasta;
- \`claude -r "auth-refactor"\`: retoma uma sessão pelo ID ou pelo nome;
- \`claude --add-dir ../lib\`: dá acesso a outra pasta;
- \`claude --worktree feature-auth\`: abre a sessão numa git worktree isolada.

Resolva no laboratório as cinco tarefas de **sessões**. Digite o comando e tecle Enter.`,
      goal: 'Resolva as 5 tarefas do grupo sessões.',
      check: (s) => s.sessao >= 5,
      solve: { sessao: 5 },
      hint: 'As respostas começam com claude e uma flag: -c, -r, -p, --add-dir, --worktree.',
    },
    {
      title: 'Contexto, desfazer e atalhos',
      text: `Dentro da sessão, um \`/\` no começo chama um comando ou uma skill. Os que mais aparecem:

- \`/compact\` resume a conversa para liberar contexto; \`/clear\` começa uma conversa vazia; \`/context\` mostra o que ocupa a janela;
- \`/usage\` (ou \`/cost\`) mostra o custo da sessão e os limites do plano; \`/init\` gera um CLAUDE.md;
- \`/rewind\` (ou \`Esc\` duas vezes com o prompt vazio) abre os **checkpoints**: cada pedido seu cria um ponto de restauração das edições do Claude, e dá para voltar o código, a conversa ou os dois.

Dois limites dos checkpoints, pela documentação: arquivos que só comandos de shell mudaram não são rastreados, e eles "are designed for quick, session-level recovery", sem substituir o git.

Os atalhos: \`Esc\` interrompe o Claude e mantém o que já foi feito; \`Shift+Tab\` alterna os modos de permissão (inclusive o plan mode); \`Ctrl+C\` interrompe ou limpa a entrada; \`Ctrl+R\` busca no histórico; \`\\\` + Enter quebra a linha. E dois prefixos: \`!\` roda um comando de shell direto, com a saída indo para o contexto, e \`@\` menciona um arquivo.`,
      goal: 'Resolva todas as tarefas dos grupos contexto e desfazer, e atalhos e prefixos.',
      check: (s) => s.contexto >= 6 && s.atalhos >= 6,
      solve: { contexto: 6, atalhos: 6 },
    },
  ],
};

export const L_CC_CUSTO: Lesson = {
  id: 'claude-code-custo',
  title: 'Modelos, esforço, contexto e custo',
  summary: 'Qual modelo e qual esforço usar, por que o custo acompanha o contexto e o que derruba o cache de prompt.',
  lab: { kind: 'cache' },
  refs: ['cc-model-config', 'cc-costs', 'cc-prompt-caching', 'cc-commands'],
  steps: [
    {
      title: 'Qual modelo',
      text: `O Claude Code aceita apelidos de modelo em \`/model\` e em \`--model\`. Os principais, pela documentação:

- \`sonnet\`: "for daily coding tasks";
- \`opus\`: "for complex reasoning tasks";
- \`haiku\`: "for simple tasks";
- \`opusplan\`: usa \`opus\` no plan mode e troca para \`sonnet\` na execução.

A página de custos resume a escolha: "Sonnet handles most coding tasks well and costs less than Opus. Reserve Opus for complex architectural decisions or multi-step reasoning." Para subagentes com tarefas simples, ela sugere \`model: haiku\` na configuração do subagente.`,
      lab: null,
    },
    {
      title: 'Esforço e raciocínio',
      text: `O **nível de esforço** controla quanto o modelo raciocina a cada passo: \`low\`, \`medium\`, \`high\`, \`xhigh\` e \`max\`, conforme o modelo. Muda-se com \`/effort\`, no seletor do \`/model\` ou com \`--effort\`. Pela tabela da documentação:

- \`low\`: trocas rápidas em que você revisa cada resultado;
- \`medium\`: o padrão nos modelos 5.5, para trabalho do dia a dia com escopo claro;
- \`high\`: quando verificar importa e há casos de borda, como corrigir um bug;
- \`max\`: problemas difíceis para o Claude resolver sozinho, mas "prone to overthinking, so test before adopting it broadly".

Para um único pedido, a palavra \`ultrathink\` no prompt pede raciocínio mais profundo sem mudar o esforço da sessão. Outras frases, como "think hard", são texto comum. Um detalhe de custo: tokens de raciocínio "are billed as output tokens".`,
      lab: null,
    },
    {
      title: 'O custo acompanha o contexto',
      text: `> "Token costs scale with context size: the more context Claude processes, the more tokens you use."

O que a página de custos recomenda:

- \`/clear\` entre tarefas sem relação; \`/compact\` com instruções do que manter (\`/compact Focus on code samples and API usage\`);
- tirar do CLAUDE.md instruções de fluxos específicos e passá-las para **skills**, que só carregam quando usadas;
- mandar operações verbosas (testes, logs, documentação) para **subagentes**, que devolvem só um resumo;
- cuidado com extensões: ferramentas MCP ficam adiadas por padrão (só nomes entram no contexto), mas CLIs como \`gh\` e \`aws\` ainda são mais econômicas; desligue no \`/mcp\` o servidor que não usa. Cada plugin ativo também põe no contexto, a cada turno, o nome e a descrição das skills e agentes que o Claude pode chamar.

O roadmap chama isso de "context pollution": cada integração ativa ocupa parte de uma janela finita.`,
      lab: null,
    },
    {
      title: 'Cache de prompt: o prefixo',
      text: `O modelo não lembra nada entre requisições: a cada mensagem, o Claude Code reenvia tudo. O **cache de prompt** evita reprocessar o que não mudou, mas só casa o **prefixo exato**: "a change anywhere in the prefix recomputes everything after it."

Por isso a requisição vai em camadas, do que menos muda ao que mais muda: **system prompt** (instruções e definições de ferramentas), **contexto do projeto** (CLAUDE.md, memória) e **conversa**. Conteúdo novo entra no fim e o resto vem do cache.

Algumas ações derrubam o cache: trocar de modelo ("Each model has its own cache"), compactar, ficar parado além do TTL (5 minutos ou 1 hora). No laboratório, veja o efeito.`,
      goal: 'Faça uma ação que obrigue a reprocessar a requisição inteira.',
      check: (s) => s.fullRebuilds >= 1,
      solve: { fullRebuilds: 1 },
    },
    {
      title: 'Uma sessão que preserva o cache',
      text: `Muita coisa **não** mexe no prefixo. A documentação lista, entre outras: editar arquivos do repositório, editar o CLAUDE.md no meio da sessão (ele é lido no início; a edição só entra após \`/clear\`, \`/compact\` ou reiniciar), trocar o modo de permissão, invocar skills e comandos (as instruções entram como mensagens, no fim) e criar subagentes. Conectar um servidor MCP também não, com o tool search ligado, que é o padrão.

Regra prática: troque de modelo ou de esforço entre tarefas, não no meio de uma.`,
      goal: 'Numa sessão de pelo menos 8 requisições, edite o CLAUDE.md, troque o modo, invoque uma skill e conecte um servidor MCP sem nenhuma reconstrução completa.',
      check: (s) => s.requests >= 8 && s.fullRebuilds === 0 && ['claudemd', 'modo', 'skill', 'mcp'].every((a) => (s.used ?? []).includes(a)),
      solve: { requests: 8, fullRebuilds: 0, used: ['claudemd', 'modo', 'skill', 'mcp'] },
      hint: 'Se derrubou o cache, use "nova sessão" e recomece.',
    },
  ],
};

export const L_CC_EXTENSOES: Lesson = {
  id: 'claude-code-extensoes',
  title: 'Estendendo o Claude Code: MCP, plugins e estilos',
  summary: 'Quando usar CLAUDE.md, skill, subagente, hook, MCP ou plugin, e como configurar MCP, plugins, output styles e a status line.',
  lab: { kind: 'extensions' },
  refs: ['cc-features', 'cc-mcp', 'cc-plugins', 'cc-output-styles', 'cc-statusline'],
  steps: [
    {
      title: 'Cada extensão no seu lugar',
      text: `A página *Extend Claude Code* resume o papel de cada peça: **CLAUDE.md** é contexto persistente em toda sessão; **output style** define papel, tom e formato; **skill** é conhecimento e fluxos reutilizáveis; **subagente** roda em contexto isolado e devolve um resumo; **MCP** liga serviços externos; **hook** roda algo em todo evento que casar; **code intelligence** liga o Claude a um language server. E:

> "Plugins are the packaging layer. A plugin bundles skills, hooks, subagents, and MCP servers into a single installable unit."

A mesma página traz uma tabela de **gatilhos**: o sinal de que está na hora de adicionar cada extensão. No laboratório, associe cada gatilho à extensão que a documentação indica.`,
      goal: 'Acerte os 9 gatilhos.',
      check: (s) => s.total > 0 && s.correct === s.total,
      solve: { correct: 9, total: 9 },
      hint: 'Duas situações levam à mesma extensão.',
    },
    {
      title: 'MCP no Claude Code',
      text: `Servidores MCP se adicionam pela CLI. Os exemplos da documentação:

\`\`\`bash
claude mcp add --transport http notion https://mcp.notion.com/mcp
claude mcp add --transport stdio myserver -- npx <MCP_SERVER_PACKAGE>
\`\`\`

Cada servidor tem um **escopo**:

- **local** (o padrão): só neste projeto e só para você, guardado em \`~/.claude.json\`;
- **project**: neste projeto e compartilhado com o time pelo git, em \`.mcp.json\` na raiz;
- **user**: em todos os seus projetos, também em \`~/.claude.json\`.

Se o mesmo servidor aparece em mais de um lugar, vale um só, nesta ordem: local, project, user, servidores de plugins e conectores do claude.ai. Servidores de um \`.mcp.json\` pedem aprovação antes de rodar. Dentro da sessão, \`/mcp\` mostra o estado, autentica e liga ou desliga servidores. E o **tool search** carrega só nomes de ferramentas no início, então "adding more MCP servers has minimal impact on your context window".`,
      lab: null,
    },
    {
      title: 'Plugins e marketplaces',
      text: `Um plugin "is a directory of skills, agents, hooks, MCP servers, or other components that Claude Code installs and loads as one unit". O manifesto fica em \`.claude-plugin/plugin.json\`, e as skills de um plugin ganham prefixo: a skill \`review\` do plugin \`my-plugin\` vira \`/my-plugin:review\`, para plugins diferentes conviverem.

A maioria vem de um **marketplace**, um catálogo de plugins. Pelo \`/plugin\` você instala, ativa e desativa; pelo terminal, \`claude plugin install code-review@claude-plugins-official\`.

Antes de instalar, duas consequências que a documentação destaca: um plugin ativo entra em **toda** sessão, com nomes e descrições ocupando contexto a cada turno; e "what the plugin runs, it runs as you". Quando não precisa de um conjunto, uma skill sozinha em \`~/.claude/skills/\` já vale em todos os projetos.`,
      lab: null,
    },
    {
      title: 'Output styles, status line e code intelligence',
      text: `**Output styles** mudam as instruções que o Claude Code dá ao modelo. Além do *Default*, há quatro embutidos: *Proactive* (implementa direto, assumindo decisões de rotina), *Concise* (respostas curtas), *Explanatory* (acrescenta blocos \`Insight\` explicando as escolhas) e *Learning* (os mesmos \`Insight\` e, nas decisões de design, deixa um comentário \`TODO(human)\` para você escrever). Troca-se com \`/output-style\`.

A **status line** é a barra no rodapé: roda um comando seu, que recebe os dados da sessão em JSON pelo stdin e imprime o que você quiser, como modelo, porcentagem de contexto ou custo. Configura-se em \`statusLine\` no settings, ou peça ao \`/statusline\`.

**Code intelligence** são plugins que ligam o Claude a um language server (LSP): ir para a definição em vez de procurar texto, e erros de tipo logo depois de cada edição. A página de custos lembra que isso também economiza leituras de arquivo.`,
      lab: null,
    },
  ],
};

export const L_CC_ESCALA: Lesson = {
  id: 'claude-code-escala',
  title: 'Escalar com segurança: paralelismo e boas práticas',
  summary: 'Worktrees, agent teams e as proteções e práticas de segurança do Claude Code.',
  refs: ['cc-worktrees', 'cc-agent-teams', 'cc-security', 'cc-permission-modes', 'cc-prompt-caching', 'roadmap-cc'],
  steps: [
    {
      title: 'Trabalho em paralelo',
      text: `O roadmap lista as formas de paralelizar: subagentes para tarefas paralelas com resumo, sessões em segundo plano, agent teams, worktrees e workflows dinâmicos.

**Worktrees**: cada git worktree é outro checkout em outro branch. Com \`claude --worktree feature-auth\` num terminal e outro nome num segundo terminal, duas sessões editam sem se atropelar.

**Agent teams**: uma sessão é a líder e as outras são colegas, cada uma com sua janela de contexto, que dividem uma lista de tarefas e conversam entre si. A diferença para subagentes: "Subagents report results back to the main agent. In agent teams, teammates share a task list, claim work, and communicate directly with each other." O recurso é experimental, vem desligado (\`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1\` liga) e usa "significantly more tokens than a single session". Para tarefas sequenciais ou edições no mesmo arquivo, a documentação recomenda uma sessão só ou subagentes.`,
      lab: null,
    },
    {
      title: 'Segurança',
      text: `O roadmap descreve o risco como dar a um agente de IA o poder de rodar comandos e mudar arquivos: um "intern with root access" sujeito a injeção de prompt e exfiltração de dados.

As proteções que a documentação descreve, no modo Manual: aprovação para operações sensíveis e para comandos de rede como \`curl\` e \`wget\`; pergunta antes de rodar um comando que ele não consegue analisar por completo; comandos sem regra correspondente pedem aprovação ("fail-closed"); diálogo de confiança ao abrir uma pasta nova; aprovação para servidores de um \`.mcp.json\`. O Bash pode rodar num sandbox, com isolamento de sistema de arquivos e rede (\`/sandbox\`).

As boas práticas da página:

1. revisar as mudanças sugeridas antes de aprovar;
2. não mandar conteúdo não confiável direto para o Claude por pipe;
3. usar permissões específicas por projeto em repositórios sensíveis e revisá-las com \`/permissions\`;
4. para isolar mais, rodar o Claude Code inteiro num sandbox ou num dev container;
5. no time: settings gerenciados, permissões aprovadas no controle de versão, métricas via OpenTelemetry.`,
      lab: null,
    },
    {
      title: 'Verificação',
      text: 'Quatro perguntas sobre o Claude Code no dia a dia.',
      lab: {
        kind: 'quiz',
        params: {
          title: 'Claude Code',
          questions: [
            { q: 'Você trocou de modelo no meio de uma tarefa longa. O que acontece com o cache?', options: ['nada: o conteúdo é o mesmo', 'a próxima requisição reprocessa tudo, porque cada modelo tem seu cache', 'só a última mensagem é reprocessada'], answer: 1, why: '"Each model has its own cache."' },
            { q: 'Um comando de shell que o Claude rodou apagou um arquivo que ele nunca editou. /rewind traz de volta?', options: ['sim, checkpoints guardam tudo', 'não: arquivos que só o shell mudou não são rastreados; use o git', 'só no plan mode'], answer: 1, why: 'A documentação manda usar controle de versão para esses casos.' },
            { q: 'Duas sessões do Claude Code vão mexer no mesmo repositório ao mesmo tempo. O que evita conflito de edição?', options: ['uma git worktree para cada (claude --worktree nome)', 'rodar as duas com -p', 'aumentar o esforço'], answer: 0, why: 'Cada worktree é um checkout separado, em outro branch.' },
            { q: 'Um servidor MCP precisa ser compartilhado com o time pelo git. Qual escopo?', options: ['local', 'project, em .mcp.json', 'user'], answer: 1, why: 'O escopo project fica em .mcp.json na raiz do projeto.' },
          ],
        },
      },
      goal: 'Acerte as 4 perguntas.',
      check: (s) => s.total > 0 && s.correct === s.total,
      solve: { correct: 4, total: 4 },
    },
  ],
};

/** Passo extra no fim da aula de hooks. */
export const CC_EXTRA_STEPS: { lesson: string; refs: string[]; step: Step }[] = [
  {
    lesson: 'claude-code-hooks',
    refs: ['cc-hooks'],
    step: {
      title: 'Outros eventos e tipos de hook',
      text: `Além de \`PreToolUse\`, \`PostToolUse\` e \`Stop\`, a documentação lista dezenas de eventos. Alguns úteis:

- \`SessionStart\` e \`SessionEnd\`: quando a sessão começa (ou é retomada) e termina;
- \`UserPromptSubmit\`: quando você envia um pedido, antes de o Claude processá-lo;
- \`PermissionRequest\`: quando uma chamada precisa de decisão de permissão;
- \`SubagentStop\`, \`PreCompact\` e \`PostCompact\`, \`ConfigChange\`: fim de subagente, antes e depois da compactação, mudança de configuração.

E há cinco **tipos** de hook: \`command\` (um comando de shell, com o JSON no stdin), \`http\` (um POST com o mesmo JSON), \`mcp_tool\` (chama uma ferramenta de um servidor MCP), \`prompt\` (um modelo avalia e devolve a decisão em JSON) e \`agent\` (um subagente que pode ler arquivos antes de decidir; experimental).`,
      lab: null,
    },
  },
];
