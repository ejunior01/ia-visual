import type { Module } from './types';
import { PERM_SOLUTION } from '../ai/harness';

/**
 * Módulo de harness e Claude Code. Tudo aqui vem das fontes em resources.ts (grupo "harness"), lidas em
 * dezembro de 2026. Citações literais ficam entre aspas e em inglês, como no original.
 */
export const MH: Module = {
  id: 'harness',
  n: 9,
  title: 'Harness e Claude Code',
  tagline: 'O programa em volta do modelo: o laço, o contexto, as permissões e os hooks, e como o Claude Code organiza tudo isso.',
  lessons: [
    {
      id: 'o-que-e-harness',
      title: 'O que é um harness',
      summary: 'O modelo decide; o harness executa, guarda, limita e verifica. O laço coletar contexto, agir e verificar.',
      lab: { kind: 'agent' },
      refs: ['agent-sdk', 'cc-overview', 'cc-best', 'effective-agents'],
      steps: [
        {
          title: 'Modelo e harness',
          text: `O modelo recebe texto e devolve texto, às vezes pedindo uma ferramenta. Todo o resto é trabalho do programa em volta dele, o **harness**: executar a ferramenta e devolver o resultado, manter o histórico, decidir quando parar, pedir permissão, resumir a conversa quando a janela enche.

O **Claude Code** é um harness. A documentação o define assim:

> "Claude Code is an agentic coding tool that reads your codebase, edits files, runs commands, and integrates with your development tools."

Em setembro de 2025 a Anthropic renomeou o Claude Code SDK para **Claude Agent SDK**, porque o harness que move o Claude Code "can power many other types of agents, too". O princípio por trás, nas palavras do artigo: "give your agents a computer".

O laboratório ao lado é um harness mínimo: o laço que mostra cada pensamento, chamada de ferramenta e observação, e pausa para pedir aprovação antes de mandar um e-mail.`,
        },
        {
          title: 'O laço: coletar contexto, agir, verificar',
          text: `O artigo do Agent SDK descreve o ciclo do Claude Code como **coletar contexto → agir → verificar o trabalho → repetir**.

**Coletar contexto**
- **Busca agêntica**: o agente usa o sistema de arquivos com \`grep\` e \`tail\`; a própria estrutura de pastas é "a form of context engineering".
- **Busca semântica**: é mais rápida, mas "less accurate, more difficult to maintain, and less transparent". A recomendação é começar pela busca agêntica.
- **Subagentes**: paralelizam e isolam o contexto, cada um com sua janela.
- **Compactação**: resume as mensagens anteriores quando o limite do contexto se aproxima.

**Agir**
- **Ferramentas**: "the primary building blocks of execution".
- **Bash e scripts**: por exemplo, baixar um PDF, converter para texto e buscar nele.
- **Gerar código**: por exemplo, scripts Python que criam planilhas e apresentações.
- **MCP**: integrações prontas com serviços externos.

Rode as três tarefas do laboratório e observe o ciclo se repetir.`,
          goal: 'Conclua as três tarefas do agente.',
          check: (s) => s.finished?.length >= 3,
          solve: { finished: ['cambio', 'api', 'email'] },
        },
        {
          title: 'Verificar o próprio trabalho',
          text: `O artigo lista três formas de o agente conferir o que fez:

1. **Regras**: lint e checagem de tipos. O exemplo do artigo: gerar TypeScript em vez de JavaScript, porque o compilador dá mais retorno.
2. **Retorno visual**: capturas de tela para conferir layout, estilo, hierarquia e responsividade, por exemplo com o MCP do Playwright.
3. **LLM como juiz**: funciona, mas o artigo avisa que "generally not a very robust method, and can have heavy latency tradeoffs".

O guia de boas práticas do Claude Code resume o trabalho de quem monta o ambiente em três frases, que organizam o resto deste módulo:

> "tell Claude what it can't see, give it a check to run, and enforce the rules that can't have exceptions."

O que o Claude não vê vai no **CLAUDE.md**. A verificação é um teste, um build ou uma captura de tela. As regras sem exceção ficam em **permissões** e **hooks**, não no prompt.`,
        },
        {
          title: 'Verificação',
          text: 'Três perguntas sobre o papel do harness, todas respondidas pelos artigos citados.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Harness',
              questions: [
                { q: 'Quem executa uma ferramenta que o modelo pediu?', options: ['o próprio modelo, internamente', 'o harness, que depois devolve o resultado ao modelo', 'o provedor da API, automaticamente'], answer: 1, why: 'O modelo só emite o pedido. Executar, devolver o resultado e decidir o próximo passo é papel do programa em volta.' },
                { q: 'Por onde o artigo do Agent SDK recomenda começar a coleta de contexto?', options: ['busca semântica com embeddings', 'busca agêntica no sistema de arquivos (grep, tail)', 'colocar o repositório inteiro no prompt'], answer: 1, why: 'A busca semântica é mais rápida, mas o artigo a chama de menos precisa, mais difícil de manter e menos transparente.' },
                { q: 'Qual forma de verificação o artigo considera pouco robusta e lenta?', options: ['lint', 'capturas de tela', 'LLM como juiz'], answer: 2, why: '"generally not a very robust method, and can have heavy latency tradeoffs".' },
              ],
            },
          },
          goal: 'Acerte as 3 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 3, total: 3 },
        },
      ],
    },
    {
      id: 'harness-longo',
      title: 'Harness para tarefas longas',
      summary: 'Como um agente constrói um app ao longo de muitas sessões sem memória, pelo artigo da Anthropic de novembro de 2025.',
      lab: { kind: 'harness' },
      refs: ['harness-long', 'context-eng', 'cc-best'],
      steps: [
        {
          title: 'Sessões sem memória',
          text: `Tarefas grandes não cabem numa janela de contexto. O agente trabalha em sessões, e o artigo *Effective harnesses for long-running agents* (Anthropic, novembro de 2025) parte deste fato: "each new session begins with no memory of what came before".

Mesmo com compactação, um modelo de ponta que recebe só um pedido de alto nível ("faça um clone do claude.ai") não chega a um app pronto para produção. O artigo descreve como ele falha:

1. **Tenta fazer tudo de uma vez**, o contexto acaba no meio e deixa para a próxima sessão "a feature half-implemented and undocumented".
2. **Declara vitória cedo**: uma sessão posterior vê progresso e conclui que o trabalho acabou.
3. **Marca funcionalidades como prontas sem testar de verdade**: testes de unidade ou \`curl\` passam, mas a funcionalidade não funciona de ponta a ponta.
4. **Gasta tempo descobrindo como rodar o app** a cada sessão.

O laboratório começa com tudo desligado. Veja o agente se perder.`,
        },
        {
          title: 'Um inicializador e uma lista de funcionalidades',
          text: `A solução tem duas partes. Na primeira sessão, um **agente inicializador** prepara o terreno:

- \`init.sh\`, um script que sobe o servidor de desenvolvimento;
- \`claude-progress.txt\`, um registro do que os agentes fizeram;
- um **commit inicial** no git;
- uma **lista de funcionalidades** em JSON. No exemplo do artigo, mais de 200, todas começando como falhando.

As sessões seguintes usam um **agente de código**. Segundo o artigo, os dois são agentes separados "only because they have different initial user prompts": prompt de sistema, ferramentas e harness são os mesmos.

Cada item da lista tem \`category\`, \`description\`, \`steps\` e \`passes\`. O agente só pode mudar \`passes\`, e o prompt é duro: "It is unacceptable to remove or edit tests because this could lead to missing or buggy functionality". Por que JSON? Os autores observaram que o modelo "is less likely to inappropriately change or overwrite JSON files compared to Markdown files".`,
          goal: 'Ligue a feature_list.json e veja o agente parar de declarar vitória cedo.',
          check: (s) => s.featureList === true && s.declaredEarly === false,
          solve: { featureList: true, declaredEarly: false },
          hint: 'Sem a lista, o agente decide sozinho quando o app "está pronto".',
        },
        {
          title: 'Uma funcionalidade por vez, com rastro',
          text: `O agente de código trabalha **uma funcionalidade por vez**. Ao terminar cada uma, faz um commit no git "with descriptive commit messages" e escreve um resumo no arquivo de progresso.

Com isso, a sessão seguinte sabe exatamente onde a anterior parou, e o git permite reverter uma mudança ruim e voltar a um estado que funcionava. Sem isso, cada sessão começa relendo o código para adivinhar o que já foi feito.`,
          goal: 'Trabalhe uma funcionalidade por vez, com notas e git, sem deixar nada pela metade.',
          check: (s) => s.incremental === true && s.progress === true && s.half === 0,
          solve: { incremental: true, progress: true, half: 0 },
        },
        {
          title: 'Testar como um usuário',
          text: `A falha mais traiçoeira: o agente marca a funcionalidade como pronta porque os testes de unidade e o \`curl\` no servidor passaram, mas não percebe que ela "didn't work end-to-end".

O que resolveu, segundo o artigo: pedir explicitamente automação de navegador e que ele testasse "as a human user would". No experimento, a ferramenta foi o **MCP do Puppeteer**, com capturas de tela. Uma limitação registrada: o Claude "can't see browser-native alert modals through the Puppeteer MCP".

Agora junte tudo e faça o app ficar pronto de verdade.`,
          goal: 'Termine as 12 funcionalidades em até 10 sessões, sem nenhum bug escondido.',
          check: (s) => s.ok === true,
          solve: { ok: true },
          hint: 'Cada peça do harness corrige um dos quatro modos de falha. Falta alguma?',
        },
        {
          title: 'O começo de cada sessão',
          text: `O artigo prescreve como cada agente de código começa:

1. Rodar \`pwd\` para ver em que pasta está; ele só pode editar arquivos ali.
2. Ler o \`git log\` e o arquivo de progresso para saber o que foi feito.
3. Ler a lista de funcionalidades e escolher a de maior prioridade que ainda não passa.

Depois, subir o servidor com \`init.sh\` e rodar um teste básico de ponta a ponta **antes** de começar algo novo, para não construir em cima de algo quebrado. A sessão termina com um commit e a atualização do progresso.

Um \`init.sh\` para um projeto .NET + React poderia ser assim (exemplo nosso, não do artigo):

\`\`\`bash
#!/usr/bin/env bash
set -euo pipefail
dotnet restore api
(cd web && npm ci)
dotnet run --project api &
(cd web && npm run dev)
\`\`\`

O artigo deixa uma questão em aberto: se um único agente de propósito geral é o melhor desenho, ou se agentes especializados (testes, QA, limpeza) fariam melhor.`,
        },
      ],
    },
    {
      id: 'claude-code-memoria',
      title: 'Claude Code: CLAUDE.md e configurações',
      summary: 'Dizer ao Claude o que ele não vê: os arquivos de memória, a ordem em que entram e as configurações do projeto.',
      lab: { kind: 'claudemd' },
      refs: ['cc-memory', 'cc-settings', 'cc-best', 'cc-overview'],
      steps: [
        {
          title: 'Onde o Claude Code roda',
          text: `O Claude Code roda no **terminal** (comando \`claude\`), em extensões para **VS Code** e **JetBrains**, no **app desktop**, na **web** (claude.ai/code) e nos apps de celular. A documentação lista o que ele faz: automatizar tarefas como testes e lint, construir funcionalidades e corrigir bugs, criar commits e PRs, conectar ferramentas via MCP, rodar subagentes em paralelo, ser usado em scripts com \`claude -p\` e se adaptar ao projeto com **CLAUDE.md**, **skills** e **hooks**.

Instalação, pela documentação:

\`\`\`bash
curl -fsSL https://claude.ai/install.sh | bash
\`\`\`

No Windows, \`winget install Anthropic.ClaudeCode\`; no macOS, também \`brew install --cask claude-code\`.`,
        },
        {
          title: 'Onde ficam os CLAUDE.md',
          text: `Do mais amplo para o mais específico:

1. **Política gerenciada**: \`/etc/claude-code/CLAUDE.md\` no Linux (há caminhos equivalentes no macOS e no Windows).
2. **Usuário**: \`~/.claude/CLAUDE.md\`, vale para todos os projetos.
3. **Projeto**: \`./CLAUDE.md\` ou \`./.claude/CLAUDE.md\`, vai para o git.
4. **Local**: \`./CLAUDE.local.md\`, só seu; coloque no \`.gitignore\`.

Na abertura, o Claude Code lê os arquivos da pasta atual e de todas as pastas acima dela, da raiz até a pasta de trabalho; na mesma pasta, o \`CLAUDE.local.md\` vem depois do \`CLAUDE.md\`. E eles se somam:

> "All discovered files are concatenated into context rather than overriding each other."

Os CLAUDE.md de **subpastas** só entram quando o Claude lê, escreve ou edita um arquivo naquela subpasta.`,
          goal: 'Faça o api/CLAUDE.md entrar no contexto.',
          check: (s) => s.loaded?.includes('/repo/api/CLAUDE.md'),
          solve: { loaded: ['/repo/api/CLAUDE.md'] },
          hint: 'Ele não carrega no início: o Claude precisa mexer em algo dentro de api/.',
        },
        {
          title: 'Imports e regras por caminho',
          text: `Um CLAUDE.md pode puxar outro arquivo com \`@caminho/arquivo.md\`. O caminho é relativo ao arquivo que importa, e os imports podem encadear, "with a maximum depth of four hops".

Instruções que só valem para parte do código vão em \`.claude/rules/*.md\`. Com \`paths:\` no frontmatter, a regra só entra quando o Claude abre um arquivo que casa com o padrão; sem \`paths\`, entra no início, como o CLAUDE.md:

\`\`\`markdown
---
paths:
  - "web/**/*.test.tsx"
---
Testes com Testing Library; nada de snapshot.
\`\`\``,
          goal: 'Faça a regra de testes do front (testes-web.md) entrar no contexto.',
          check: (s) => s.loaded?.includes('/repo/.claude/rules/testes-web.md'),
          solve: { loaded: ['/repo/.claude/rules/testes-web.md'] },
        },
        {
          title: 'O que escrever',
          text: `Pela documentação e pelo guia de boas práticas:

- **Só o que o Claude não descobriria lendo o código**: comandos de build e teste, convenções, armadilhas do projeto.
- **Curto**: "target under 200 lines per CLAUDE.md file".
- **Específico e verificável**: "Use 2-space indentation" em vez de "Format code properly"; "Run \`npm test\` before committing" em vez de "Test your changes".
- **Comece com \`/init\`**, que gera um CLAUDE.md inicial a partir do projeto.

E o limite mais importante:

> "Claude treats CLAUDE.md files and auto memory as context. They aren't enforced configuration."

O CLAUDE.md orienta, não garante. O que não pode ter exceção vai para permissões e hooks, nas próximas aulas.

A **memória automática** é separada: o Claude anota sozinho o que aprende, em notas de quatro tipos (\`user\`, \`feedback\`, \`project\`, \`reference\`) com um índice \`MEMORY.md\`, do qual só as primeiras 200 linhas ou 25 KB entram no início da sessão. O comando \`/memory\` liga e desliga.`,
        },
        {
          title: 'settings.json e a precedência',
          text: `Configurações (permissões, hooks, modelo, variáveis) ficam em JSON, em quatro níveis. Do que manda mais para o que manda menos:

1. **Gerenciadas** pela organização;
2. **Linha de comando**, com \`--settings\`;
3. **Projeto local**: \`.claude/settings.local.json\`, fora do git;
4. **Projeto compartilhado**: \`.claude/settings.json\`, no git;
5. **Usuário**: \`~/.claude/settings.json\`.

Listas não se sobrescrevem: "Claude Code combines the lists instead of picking one". O exemplo da documentação:

\`\`\`json
{
  "permissions": {
    "allow": ["Bash(npm run lint)", "Bash(npm run test *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)"]
  }
}
\`\`\`

O comando \`/status\` mostra de onde cada configuração veio.`,
        },
      ],
    },
    {
      id: 'claude-code-permissoes',
      title: 'Permissões: allow, ask e deny',
      summary: 'Modos de permissão, a sintaxe das regras e a ordem em que são avaliadas.',
      lab: { kind: 'permissions' },
      refs: ['cc-permissions', 'cc-permission-modes', 'cc-settings', 'cc-best'],
      steps: [
        {
          title: 'Os modos de permissão',
          text: `O modo define o que roda sem perguntar quando nenhuma regra decide. A tabela da documentação:

- \`default\` (na interface, *Manual*): só leituras de arquivo na pasta de trabalho e ações que não precisam de aprovação. Para trabalho sensível e código desconhecido.
- \`acceptEdits\`: leituras, edições de arquivo e comandos comuns de sistema de arquivos (\`mkdir\`, \`touch\`, \`mv\`, \`cp\`).
- \`plan\`: leituras e exploração; o Claude propõe um plano e não edita o código.
- \`auto\`: tudo, com verificações de segurança em segundo plano (um classificador revisa as ações). Para tarefas longas.
- \`dontAsk\`: só leituras e ferramentas pré-aprovadas; o que pediria aprovação é negado. Para CI e scripts.
- \`bypassPermissions\`: tudo. A documentação: "Only use this mode in isolated environments like containers, VMs, or dev containers without internet access, where Claude Code cannot damage your host system."

Em qual modo a sessão começa: no terminal e na extensão do VS Code, o padrão embutido é \`auto\` nas versões recentes; com \`claude -p\` e no Agent SDK, é \`default\`. \`--permission-mode\` e \`permissions.defaultMode\` mudam isso. Durante a sessão, \`Shift+Tab\` alterna os modos. Regras de \`deny\` bloqueiam em qualquer modo, inclusive \`bypassPermissions\`.`,
        },
        {
          title: 'A sintaxe das regras',
          text: `Uma regra é o nome da ferramenta, com um especificador opcional entre parênteses:

- \`Bash\` ou \`Bash(*)\`: qualquer comando.
- \`Bash(npm run build)\`: só esse comando.
- \`Read(./.env)\`, \`Edit(./src/**)\`: caminhos.
- \`WebFetch(domain:example.com)\`: um domínio.
- \`mcp__github__*\`: todas as ferramentas do servidor MCP \`github\`.

No Bash, \`*\` casa qualquer texto, **inclusive espaços**. Por isso a posição importa: \`Bash(git log *)\` libera só \`git log\`, enquanto \`Bash(git *)\` libera qualquer comando git. Um \`*\` precedido de espaço no fim também casa o comando sozinho (\`Bash(ls *)\` casa \`ls\`), mas \`Bash(ls*)\` também casaria \`lsof\`. A forma \`:*\` no fim equivale a \` *\`.

Um limite registrado na documentação: \`Bash(curl *)\` não impede \`/usr/bin/curl\`. Regras casam o texto do comando, não a intenção.`,
        },
        {
          title: 'A ordem: deny, ask, allow',
          text: `> "Rules are evaluated in order: deny, then ask, then allow. The first match in that order determines the outcome, and rule specificity doesn't change the order."

Ou seja, um \`deny\` amplo vence um \`allow\` estreito, e um \`ask\` vence qualquer \`allow\`. Leitura de arquivos não pede aprovação no modo \`default\`; o resto, sem regra, pergunta.

O laboratório começa com \`Bash(git *)\` liberado, o que deixa até \`git push\` passar sem ninguém olhar. Escreva regras para que cada chamada da tabela dê o resultado da coluna "queremos".`,
          goal: 'No modo default, faça as 12 chamadas darem o resultado esperado.',
          check: (s) => s.mode === 'default' && s.total > 0 && s.correct === s.total,
          solve: { mode: 'default', correct: 12, total: 12 },
          hint: `Uma solução: allow ${PERM_SOLUTION.allow.join(', ')}; ask ${PERM_SOLUTION.ask.join(', ')}; deny ${PERM_SOLUTION.deny.join(', ')}.`,
        },
        {
          title: 'Quem garante a regra',
          text: `> "Permission rules are enforced by Claude Code, not by the model."

O modelo pode querer rodar \`git push\`; quem decide é o harness, antes de executar. Por isso o guia de boas práticas manda colocar em regras, hooks ou configurações gerenciadas o que não pode ter exceção, e não no CLAUDE.md.

Para rodar sem ninguém olhando (CI, scripts), o modo \`dontAsk\` transforma toda pergunta em negação: o que você liberou roda, o resto não.`,
          goal: 'Com uma regra ask para git push, mude para dontAsk e veja o push ser negado.',
          check: (s) => s.mode === 'dontAsk' && s.pushList === 'ask' && s.pushOutcome === 'deny',
          solve: { mode: 'dontAsk', pushList: 'ask', pushOutcome: 'deny' },
        },
      ],
    },
    {
      id: 'claude-code-hooks',
      title: 'Hooks: regras sem exceção',
      summary: 'Comandos que o Claude Code roda em pontos fixos: antes e depois de cada ferramenta, e antes de encerrar.',
      lab: { kind: 'hooks' },
      refs: ['cc-hooks', 'cc-best'],
      steps: [
        {
          title: 'Eventos, matchers e handlers',
          text: `Um hook é um comando que o Claude Code executa num evento do ciclo de vida. A documentação lista dezenas de eventos; os mais usados:

- \`SessionStart\`: quando a sessão começa ou é retomada.
- \`UserPromptSubmit\`: quando você envia um pedido, antes de o Claude processá-lo.
- \`PreToolUse\`: antes de uma ferramenta rodar; **pode bloquear**.
- \`PostToolUse\`: depois de uma ferramenta rodar com sucesso.
- \`Stop\`: quando o Claude termina de responder.
- \`PreCompact\`: antes da compactação do contexto.

A configuração tem três níveis: evento → grupo com \`matcher\` (nome da ferramenta, lista como \`Edit|Write\` ou regex) → handlers. O handler recebe no stdin um JSON com \`session_id\`, \`cwd\`, \`hook_event_name\` e, nos eventos de ferramenta, \`tool_name\` e \`tool_input\`.`,
        },
        {
          title: 'Bloquear antes: PreToolUse',
          text: `O código de saída decide:

- **0**: sucesso. Se o stdout for um objeto JSON, ele é lido.
- **2**: erro que bloqueia. No \`PreToolUse\`, a chamada não roda, e o stderr vira o motivo que o Claude lê.
- **Qualquer outro**: erro que **não** bloqueia. A documentação avisa: "To enforce a policy, use \`exit 2\`."

A alternativa ao exit 2 é sair com 0 e devolver JSON com \`"permissionDecision": "deny"\`. E silêncio não é aprovação: "The hook can deny the call, but staying silent doesn't approve it."

O campo \`if\` restringe o handler a chamadas que casam uma regra de permissão, como \`Bash(rm *)\`.`,
          goal: 'Bloqueie o rm -rf com um hook PreToolUse.',
          check: (s) => s.rmBlocked === true,
          solve: { rmBlocked: true },
          hint: 'Experimente exit 1 primeiro e leia o que acontece.',
        },
        {
          title: 'Depois e no fim: PostToolUse e Stop',
          text: `\`PostToolUse\` roda depois da ferramenta, então não pode desfazê-la, mas é o lugar para formatar o que foi editado. O guia de boas práticas usa um hook em \`Edit|Write\` que roda o prettier.

\`Stop\` roda quando o Claude quer encerrar. Com exit 2, ele **não para**: o stderr volta como retorno e o turno continua. O exemplo do guia:

\`\`\`bash
pnpm tsc --noEmit 1>&2 || exit 2
\`\`\`

Se a checagem de tipos falhar, o Claude vê os erros e precisa corrigi-los antes de terminar. É a "check to run" do guia, garantida pelo harness em vez de pedida no prompt. Num projeto .NET, o mesmo papel poderia ser \`dotnet build 1>&2 || exit 2\` (exemplo nosso).`,
          goal: 'Faça o turno terminar com o código formatado, compilando e sem o rm executado.',
          check: (s) => s.formatted === true && s.typeErrors === 0 && s.rmBlocked === true,
          solve: { formatted: true, typeErrors: 0, rmBlocked: true },
        },
      ],
    },
    {
      id: 'claude-code-automacao',
      title: 'Subagentes, skills e claude -p',
      summary: 'Delegar com contexto limpo, empacotar procedimentos e rodar o Claude Code em scripts e no CI.',
      refs: ['cc-subagents', 'cc-skills', 'cc-headless', 'cc-workflows', 'cc-memory', 'cc-hooks', 'context-eng'],
      steps: [
        {
          title: 'Subagentes',
          text: `Um subagente é um arquivo Markdown com frontmatter em \`.claude/agents/\` (projeto) ou \`~/.claude/agents/\` (usuário). O corpo é o prompt de sistema. O exemplo da documentação:

\`\`\`markdown
---
name: code-reviewer
description: Reviews code for quality and best practices
tools: Read, Glob, Grep
model: sonnet
---
You are a code reviewer...
\`\`\`

> "Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules."

O Claude decide quando delegar pela \`description\`. Se \`tools\` for omitido, o subagente herda as ferramentas. Há subagentes embutidos: **Explore** (busca no código, sem ferramentas de edição), **Plan** (pesquisa no plan mode) e **general-purpose** (tarefas de várias etapas).`,
          lab: null,
        },
        {
          title: 'Skills e comandos',
          text: `No Claude Code, uma Agent Skill (módulo anterior) fica em \`.claude/skills/<nome>/SKILL.md\` no projeto ou em \`~/.claude/skills/<nome>/SKILL.md\`. O Claude a usa quando a descrição casa com o pedido, ou você a chama com \`/nome-da-skill\`.

Os antigos comandos personalizados viraram skills: "Custom commands have been merged into skills". Um arquivo em \`.claude/commands/deploy.md\` continua funcionando como \`/deploy\`.

Para um procedimento com efeitos colaterais, como um deploy, use \`disable-model-invocation: true\`: só você chama, o Claude não decide sozinho. E uma linha no formato !\`comando\`, como !\`git diff HEAD\`, roda antes de o Claude ver a skill: a linha é trocada pela saída do comando.`,
          lab: null,
        },
        {
          title: 'claude -p: o Claude Code em scripts',
          text: `\`-p\` (ou \`--print\`) roda sem interface e sai com código 0 em caso de sucesso:

\`\`\`bash
claude -p "Find and fix the bug in auth.py" --allowedTools "Read,Edit,Bash"
git log --oneline -20 | claude -p "summarize these recent commits"
claude -p "Summarize this project" --output-format json | jq -r '.result'
\`\`\`

Com \`--output-format json\`, a resposta vem em \`result\`, junto com \`session_id\` e \`total_cost_usd\`. Com \`--resume <session_id>\` você continua a mesma conversa. Para scripts, a documentação recomenda \`--bare\`, que pula hooks, skills, MCP e CLAUDE.md.

Chamando de um programa .NET (exemplo nosso, usando só os campos documentados):

\`\`\`csharp
using System.Diagnostics;
using System.Text.Json;

var psi = new ProcessStartInfo("claude") { RedirectStandardOutput = true };
foreach (var a in new[] { "-p", "Resuma as mudanças do último commit",
                          "--output-format", "json",
                          "--allowedTools", "Bash(git log *),Bash(git diff *)" })
    psi.ArgumentList.Add(a);

using var proc = Process.Start(psi)!;
var json = await proc.StandardOutput.ReadToEndAsync();
await proc.WaitForExitAsync();

using var doc = JsonDocument.Parse(json);
Console.WriteLine(doc.RootElement.GetProperty("result").GetString());
Console.WriteLine(doc.RootElement.GetProperty("total_cost_usd").GetDecimal());
\`\`\``,
          lab: null,
        },
        {
          title: 'Planejar, paralelizar, retomar',
          text: `Fluxos da documentação:

- **Plan mode**: \`claude --permission-mode plan\`, ou \`Shift+Tab\` até a barra mostrar o modo de plano. O Claude pesquisa e propõe antes de editar.
- **Sessões paralelas**: \`claude --worktree feature-auth\` abre uma sessão num git worktree isolado; outro terminal com outro nome abre outra. O repositório precisa de pelo menos um commit.
- **Retomar**: \`claude --continue\` volta à conversa mais recente da pasta; \`claude --resume\` deixa escolher; \`/resume\` funciona dentro de uma sessão.
- **Delegar pesquisa**: "use a subagent to investigate how our auth system handles token refresh".`,
          lab: null,
        },
        {
          title: 'Verificação',
          text: 'Para fechar o módulo, cinco perguntas sobre Claude Code e harness, todas respondidas pela documentação citada.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Claude Code',
              questions: [
                { q: 'Seu CLAUDE.md diz "nunca rode rm -rf". Isso garante que não vai acontecer?', options: ['sim, o CLAUDE.md é configuração imposta', 'não: é contexto; para garantir, use uma regra deny ou um hook', 'só se estiver no ~/.claude/CLAUDE.md'], answer: 1, why: '"They aren\'t enforced configuration." Quem impõe são as permissões e os hooks.' },
                { q: 'Há allow Bash(git *) e ask Bash(git push *). O que acontece com git push no modo default?', options: ['roda direto, porque allow foi declarado primeiro', 'pergunta: ask é avaliado antes de allow', 'é negado'], answer: 1, why: 'A ordem é deny, ask, allow, e a especificidade não muda a ordem.' },
                { q: 'Um hook PreToolUse sai com código 1 e sem JSON. A ferramenta roda?', options: ['não, qualquer erro bloqueia', 'sim: só exit 2 (ou JSON deny) bloqueia', 'depende do modo'], answer: 1, why: '"To enforce a policy, use exit 2."' },
                { q: 'No harness para tarefas longas, por que a lista de funcionalidades é JSON?', options: ['porque é mais curta', 'porque o modelo tende menos a alterar ou sobrescrever JSON indevidamente do que Markdown', 'porque o Claude Code só lê JSON'], answer: 1, why: 'É a justificativa dada no artigo.' },
                { q: 'O que um subagente devolve à conversa principal?', options: ['todo o seu histórico', 'o resultado do trabalho, feito na própria janela de contexto', 'nada'], answer: 1, why: 'Cada subagente roda na própria janela; a conversa principal não recebe o histórico dele.' },
              ],
            },
          },
          goal: 'Acerte as 5 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 5, total: 5 },
        },
      ],
    },
  ],
};
