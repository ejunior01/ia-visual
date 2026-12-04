import type { Module } from './types';

export const M7: Module = {
  id: 'mcp',
  n: 7,
  title: 'Model Context Protocol',
  tagline: 'Um padrão aberto para conectar aplicações de IA a ferramentas e dados. Versão 2026-07-28.',
  lessons: [
    {
      id: 'mcp-arquitetura',
      title: 'Por que MCP e como é a arquitetura',
      summary: 'Host, cliente e servidor: escreva a integração uma vez e use em qualquer aplicação compatível.',
      lab: { kind: 'mcp' },
      refs: ['mcp-intro', 'mcp-spec', 'academy'],
      steps: [
        {
          title: 'O problema N × M',
          text: `Sem um padrão, cada aplicação de IA (IDE, chat, agente) precisa de uma integração própria com cada sistema (GitHub, banco, Jira, seu ERP). N aplicações × M sistemas.

O **MCP** define um protocolo comum: quem expõe dados e ferramentas escreve **um servidor MCP**, e qualquer aplicação que fale MCP consegue usá-lo. A especificação cita a inspiração no "Language Server Protocol", que fez o mesmo para editores e linguagens.`,
        },
        {
          title: 'Host, cliente, servidor',
          text: `1. **Host**: a aplicação de IA (Claude Desktop, VS Code, o seu agente). Ela controla o modelo e a interface.
2. **Cliente**: um conector dentro do host, **um por servidor**.
3. **Servidor**: o programa que expõe ferramentas, recursos e prompts. Local (via **stdio**, como subprocesso) ou remoto (via **Streamable HTTP**).

A camada de dados é **JSON-RPC 2.0**: requisições com \`id\`, \`method\` e \`params\`; respostas com \`result\` ou \`error\`.`,
        },
        {
          title: 'Conhecendo o servidor',
          text: `Na versão **2026-07-28**, o cliente pode perguntar ao servidor quem ele é com \`server/discover\`: versões suportadas, capacidades (tools, resources, prompts), instruções e por quanto tempo pode guardar a resposta em cache (\`ttlMs\`).

O laboratório é um inspetor ligado a um servidor simulado de notas de reunião. Envie o \`server/discover\` e leia a resposta.`,
          goal: 'Envie server/discover.',
          check: (s) => s.methods?.includes('server/discover'),
          solve: { methods: ['server/discover'] },
        },
      ],
    },
    {
      id: 'mcp-primitivos',
      title: 'Ferramentas, recursos e prompts',
      summary: 'Três primitivos com donos diferentes: o modelo decide ferramentas, a aplicação decide recursos, o usuário decide prompts.',
      lab: { kind: 'mcp' },
      refs: ['mcp-tools', 'mcp-resources', 'mcp-prompts', 'mcp-spec'],
      steps: [
        {
          title: 'Ferramentas (controladas pelo modelo)',
          text: `"Tools in MCP are designed to be **model-controlled**": o modelo as descobre e chama. \`tools/list\` devolve nome, descrição e \`inputSchema\` de cada ferramenta: o host repassa isso ao modelo, como no módulo Ferramentas. \`tools/call\` executa.

O resultado tem \`content\` (texto, imagem…) e, se a ferramenta declarou \`outputSchema\`, também \`structuredContent\`. Falha de execução volta como resultado com \`isError: true\`, para o modelo poder corrigir; ferramenta inexistente é erro de protocolo.`,
          goal: 'Liste as ferramentas e chame buscar_notas.',
          check: (s) => s.methods?.includes('tools/list') && s.methods?.includes('tools/call'),
          solve: { methods: ['tools/list', 'tools/call'] },
        },
        {
          title: 'Recursos (controlados pela aplicação)',
          text: `"Resources in MCP are designed to be **application-driven**, with host applications determining how to incorporate context based on their needs." São dados identificados por **URI** (\`notas://reunioes/2026-12-02\`, \`file:///…\`): arquivos, registros, esquemas de banco. A **aplicação** decide o que anexar ao contexto, por exemplo deixando o usuário escolher, como anexar um arquivo.

\`resources/list\`, \`resources/templates/list\` (URIs com parâmetros) e \`resources/read\`.`,
          goal: 'Leia uma nota com resources/read.',
          check: (s) => s.methods?.includes('resources/read'),
          solve: { methods: ['resources/read'] },
        },
        {
          title: 'Prompts (controlados pelo usuário)',
          text: `"Prompts are designed to be **user-controlled**": modelos reutilizáveis que o servidor oferece, com argumentos, para o usuário escolher. Na interface viram comandos (por exemplo \`/resumir_reuniao\`). \`prompts/get\` devolve as mensagens já montadas.

Regra de bolso: **o modelo escolhe** ferramentas, **a aplicação escolhe** recursos, **o usuário escolhe** prompts.`,
          goal: 'Peça o prompt resumir_reuniao.',
          check: (s) => s.methods?.includes('prompts/get'),
          solve: { methods: ['prompts/get'] },
        },
      ],
    },
    {
      id: 'mcp-protocolo',
      title: 'O protocolo sem estado e a entrada do usuário',
      summary: 'Em 2026-07-28 cada requisição se apresenta sozinha, e o servidor pede dados ao usuário devolvendo "input_required".',
      lab: { kind: 'mcp' },
      refs: ['mcp-spec', 'mcp-elicitation', 'mcp-deprecated', 'csharp-sdk', 'csharp-sdk-start', 'mcp-auth'],
      steps: [
        {
          title: 'Cada requisição se apresenta',
          text: `A versão 2026-07-28 é **sem estado**: não há handshake nem sessão. Toda requisição carrega em \`params._meta\`:

\`\`\`
"io.modelcontextprotocol/protocolVersion": "2026-07-28",
"io.modelcontextprotocol/clientCapabilities": {},
"io.modelcontextprotocol/clientInfo": { "name": "…", "version": "…" }
\`\`\`

Sem os campos obrigatórios, o servidor responde **-32602** (Invalid params). Com uma versão que ele não suporta, **-32022**, listando as que aceita. Isso facilita escalar servidores remotos atrás de um balanceador.`,
          goal: 'Provoque o erro -32602 (há um atalho para isso).',
          check: (s) => s.errors?.includes(-32602),
          solve: { errors: [-32602] },
        },
        {
          title: 'Quando o servidor precisa perguntar',
          text: `A ferramenta \`criar_tarefa\` precisa de um prazo. Sem ele, o servidor não guarda estado nem abre um canal: devolve um resultado com \`resultType: "input_required"\`, a pergunta em \`inputRequests\` (um pedido de **elicitação** com schema do formulário) e um \`requestState\` opaco.

O cliente pergunta ao usuário e **repete a chamada** com id novo, \`inputResponses\` e o mesmo \`requestState\`. Dados sensíveis não vão por formulário: "Servers **MUST NOT** use form mode elicitation to request sensitive information such as passwords, API keys, access tokens, or payment credentials"; para isso existe o modo URL.`,
          goal: 'Crie uma tarefa sem prazo, responda à pergunta e conclua a chamada.',
          check: (s) => s.inputRequired && s.retried,
          solve: { inputRequired: true, retried: true },
        },
        {
          title: 'Como era antes',
          text: `Na versão **2025-11-25** (agora legada), o cliente abria uma sessão com \`initialize\`, mandava \`notifications/initialized\`, e o servidor podia **enviar pedidos ao cliente** no meio de uma chamada (elicitação, sampling, roots). A versão nova trocou isso pelo padrão de várias idas e voltas, e a página de recursos descontinuados lista *Roots*, *Sampling* e *Logging* como "Deprecated in" 2026-07-28 (continuam na especificação, mas novas implementações não devem adotá-los).

Troque a versão no laboratório, abra a sessão e chame \`criar_tarefa\` sem prazo para ver o pedido vindo do servidor.`,
          goal: 'No modo legado, veja o servidor enviar elicitation/create.',
          check: (s) => s.legacyElicit,
          solve: { legacyElicit: true },
        },
        {
          title: 'Escrevendo um servidor',
          lab: null,
          text: `Há SDKs oficiais para várias linguagens, incluindo C#: "The official C# SDK for the Model Context Protocol, enabling .NET applications, services, and libraries to implement and interact with MCP clients and servers." Um servidor stdio mínimo, no formato do guia de início do SDK (confira lá a versão do protocolo suportada):

\`\`\`
var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddMcpServer()
    .WithStdioServerTransport()
    .WithToolsFromAssembly();
await builder.Build().RunAsync();

[McpServerToolType]
public static class NotasTools
{
    [McpServerTool, Description("Busca nas notas de reunião. Use para decisões e responsáveis.")]
    public static string BuscarNotas(string termo) => Notas.Buscar(termo);
}
\`\`\`

Segurança: um servidor MCP é código de terceiros com acesso aos seus dados. Instale só de fontes confiáveis, dê o mínimo de permissão, e lembre que descrições de ferramentas e resultados podem carregar injeção de prompt. Para servidores remotos, a especificação de autorização vale para transportes HTTP: "HTTP-based transport **SHOULD** conform to this specification."`,
        },
      ],
    },
  ],
};

export const M8: Module = {
  id: 'skills',
  n: 8,
  title: 'Agent Skills',
  tagline: 'Pacotes de instruções, scripts e referências que o agente carrega só quando precisa.',
  lessons: [
    {
      id: 'skills-conceito',
      title: 'Skills e a divulgação progressiva',
      summary: 'Uma skill é uma pasta com SKILL.md. O agente lê só o nome e a descrição até decidir que ela serve.',
      lab: { kind: 'skills' },
      refs: ['skills-home', 'skills-spec', 'academy', 'ms-journey'],
      steps: [
        {
          title: 'Conhecimento empacotado',
          text: `Uma **Agent Skill** é uma pasta:

\`\`\`
migracao-efcore/
├── SKILL.md          ← obrigatório: frontmatter + instruções
├── scripts/          ← código que o agente executa
├── references/       ← documentação lida sob demanda
└── assets/           ← modelos, arquivos de apoio
\`\`\`

É o jeito de dar ao agente o **conhecimento da sua equipe**: o passo a passo de uma migração segura, o formato do postmortem, as armadilhas do seu domínio (exemplos nossos). "Agent Skills are a lightweight, open format", adotado por vários produtos de agentes.`,
        },
        {
          title: 'Três níveis',
          text: `1. **Metadados**: "The name and description fields are loaded at startup for all skills", cerca de 100 tokens cada.
2. **Corpo do SKILL.md**: carregado quando o agente decide ativar a skill. Recomendação da especificação: menos de 5 mil tokens.
3. **Arquivos** em references/, scripts/, assets/: lidos (ou executados) só quando a tarefa pede.

Assim dá para ter dezenas de skills instaladas gastando quase nada de contexto. Troque o pedido no laboratório e veja a barra.`,
          goal: 'Faça a skill de migração ativar e ler a referência sobre renomear sem perda.',
          check: (s) => s.resources?.includes('references/renomear-sem-perda.md'),
          solve: { resources: ['references/renomear-sem-perda.md'] },
        },
        {
          title: 'Skills, ferramentas, MCP, subagentes',
          text: `1. **Ferramenta**: uma ação que o modelo chama.
2. **Servidor MCP**: um pacote de ferramentas e dados de um sistema externo, via protocolo.
3. **Skill**: conhecimento e procedimento (o *como fazer*), que pode usar ferramentas e scripts.
4. **Subagente**: outro agente com contexto próprio.

Uma skill de "revisão de PR" pode usar o servidor MCP do GitHub para ler o diff e um script local para rodar os testes.`,
        },
      ],
    },
    {
      id: 'escrever-skill',
      title: 'Escrevendo um SKILL.md',
      summary: 'O frontmatter tem regras rígidas, e a descrição é o que decide se a skill será usada.',
      lab: { kind: 'skillmd' },
      refs: ['skills-spec', 'skills-home', 'academy'],
      steps: [
        {
          title: 'O frontmatter',
          text: `Obrigatórios:

1. **name**: 1 a 64 caracteres, só minúsculas, dígitos e hífens, sem hífen no começo, no fim ou duplicado, e **igual ao nome da pasta**.
2. **description**: até 1024 caracteres, dizendo **o que faz e quando usar**, com as palavras que o usuário usaria.

Opcionais: \`license\`, \`compatibility\` (até 500 caracteres), \`metadata\` (mapa de chave e valor) e \`allowed-tools\` (experimental). Outros campos não fazem parte da especificação.

O laboratório começa com um SKILL.md quebrado. Conserte à mão.`,
          goal: 'Corrija todos os erros sem usar o botão de exemplo correto.',
          check: (s) => s.errors === 0 && s.edited && !s.usedExample,
          solve: { errors: 0, edited: true, usedExample: false },
          hint: 'O nome precisa ser "revisao-de-pr", o campo "autor" vai para dentro de metadata, e a descrição precisa dizer quando usar.',
        },
        {
          title: 'O corpo',
          text: `Escreva o que um especialista da sua equipe diria a alguém competente que nunca fez a tarefa:

1. **Passos** concretos, na ordem.
2. **Armadilhas** reais ("em EF Core, renomear propriedade gera DROP + ADD se você não usar RenameColumn").
3. **Ciclos de validação**: rode o script, confira a saída, corrija, repita.
4. **Referências de um nível**: links diretos para arquivos em references/, sem cadeias de arquivos que apontam para outros.

"Keep your main SKILL.md under 500 lines. Move detailed reference material to separate files." E "Keep file references one level deep from SKILL.md."`,
        },
        {
          title: 'Testar a skill',
          text: `Uma skill é testada como um prompt: com tarefas reais.

1. Ela **ativa** quando deveria? E fica quieta quando não deveria? Se não, reescreva a descrição.
2. Com ela, o agente faz melhor do que sem? Compare as trilhas.
3. O agente lê as referências na hora certa, ou nunca as encontra?

A ferramenta de referência \`skills-ref validate\` checa o formato; o comportamento, só rodando.`,
        },
      ],
    },
  ],
};
