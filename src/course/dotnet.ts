import type { ModuleDef } from './types';

/**
 * Trilha .NET. Escrita a partir da documentação da Microsoft (Microsoft.Extensions.AI, Microsoft Agent Framework,
 * Microsoft.Extensions.VectorData), do código-fonte de dotnet/extensions, da documentação do SDK de C# da Anthropic e
 * do SDK de MCP para C#, lidos em dezembro de 2026. Citações literais ficam entre aspas, em inglês. Pacotes marcados
 * como --prerelease mudam rápido: confira a documentação atual antes de copiar.
 */
export const MDOTNET: ModuleDef = {
  id: 'dotnet',
  title: 'Trilha .NET',
  tagline: 'O curso em C#: IChatClient e seu pipeline, agentes com o Microsoft Agent Framework, RAG com VectorData, um servidor MCP e um projeto final.',
  lessons: [
    {
      id: 'net-ichatclient',
      title: 'Microsoft.Extensions.AI: IChatClient e o pipeline',
      summary: 'Uma interface para conversar com qualquer modelo, e camadas de cache, chamada de função e telemetria em volta dela.',
      lab: { kind: 'meai' },
      refs: ['ms-meai', 'ms-ichatclient', 'anthropic-csharp', 'meai-builder-src', 'meai-fic-src', 'meai-cache-src'],
      steps: [
        {
          title: 'Uma interface, vários provedores',
          text: `O pacote \`Microsoft.Extensions.AI.Abstractions\` define os tipos centrais, entre eles \`IChatClient\` e \`IEmbeddingGenerator\`. A ideia é a mesma de \`ILogger\` ou \`IDistributedCache\`: "Any .NET library that provides an LLM client can implement the \`IChatClient\` interface", e o seu código depende só da interface.

Qual pacote referenciar:

- **Microsoft.Extensions.AI**: o que a maioria das aplicações usa. Traz as abstrações e os utilitários (chamada automática de função, telemetria, cache).
- **Microsoft.Extensions.AI.Abstractions**: o que bibliotecas de provedores referenciam para implementar a interface.

O SDK de C# da Anthropic (pacote \`Anthropic\`) já implementa a interface: "The SDK provides an implementation of the \`IChatClient\` interface from the \`Microsoft.Extensions.AI.Abstractions\` library." O exemplo da documentação do SDK, resumido:

\`\`\`csharp
using Anthropic;
using Microsoft.Extensions.AI;

// lê ANTHROPIC_API_KEY do ambiente
AnthropicClient client = new();

IChatClient chat = client.AsIChatClient("claude-opus-5-5")
    .AsBuilder()
    .UseFunctionInvocation()
    .Build();

Console.WriteLine(await chat.GetResponseAsync("O que é IChatClient?"));
\`\`\`

Trocar de provedor passa a ser trocar a linha que cria o cliente. O resto do código não muda.`,
          lab: null,
        },
        {
          title: 'Histórico, streaming e estado',
          text: `\`GetResponseAsync\` recebe uma lista de mensagens: "This list represents the history of all messages that are part of the conversation." O modelo não guarda nada entre chamadas. Para continuar a conversa, você junta as mensagens da resposta à lista (\`history.AddMessages(response)\`) e manda tudo de novo.

\`GetStreamingResponseAsync\` recebe os mesmos argumentos e devolve um \`IAsyncEnumerable<ChatResponseUpdate>\`, consumido com \`await foreach\`. Depois, \`ToChatResponse()\` junta os pedaços numa resposta só. A documentação observa que "Streaming APIs are nearly synonymous with AI user experiences".

A interface atende os dois tipos de serviço:

- **Sem estado**: "Stateless services require all relevant conversation history to be sent back on every request." É o caso da Messages API do Claude.
- **Com estado**: o serviço guarda o histórico. Você passa o identificador em \`ChatOptions.ConversationId\` e manda só as mensagens novas.

Os parâmetros comuns ficam em \`ChatOptions\`, como \`ModelId\`, \`MaxOutputTokens\`, \`Tools\` e \`Temperature\`. Lembre da aula de amostragem: os modelos Claude 5.5 recusam \`temperature\`, então não preencha esse campo para eles.`,
          lab: null,
        },
        {
          title: 'Chamada de função',
          text: `Na chamada de função, "Instead of sending a final response, the model requests a function invocation with specific arguments." Três tipos fazem isso funcionar:

- \`AIFunction\`: uma função que pode ser descrita ao modelo e executada.
- \`AIFunctionFactory.Create(metodo)\`: cria um \`AIFunction\` a partir de um método .NET. O nome, os parâmetros e os \`[Description]\` viram o schema da ferramenta.
- \`FunctionInvokingChatClient\`: "Wraps an \`IChatClient\` as another \`IChatClient\` that adds automatic function-invocation capabilities." É o que \`.UseFunctionInvocation()\` adiciona.

Pelo código-fonte, essa camada executa a função pedida, devolve o resultado ao modelo e repete: "This loop is repeated until there are no more function calls to make". Há um limite de idas e voltas por pedido (\`MaximumIterationsPerRequest\`: "The default value is 40."). Quando o modelo pede várias funções de uma vez, "By default, such function calls are processed serially"; \`AllowConcurrentInvocation = true\` as roda em paralelo.

Sem essa camada, o \`FunctionCallContent\` volta para o seu código, e executar a função passa a ser problema seu.`,
          goal: 'No laboratório, envie a pergunta sem nenhuma camada e veja o que volta. Depois monte um pipeline em que a ferramenta rode e a resposta chegue em texto.',
          check: (s) => s.answered && s.toolCalls > 0,
          solve: { answered: true, toolCalls: 1 },
          hint: 'Adicione .UseFunctionInvocation().',
        },
        {
          title: 'Camadas e a ordem delas',
          text: `"\`IChatClient\` instances can be layered to create a pipeline of components that each add additional functionality." Cada camada é um \`IChatClient\` que embrulha outro, como um \`DelegatingHandler\` do \`HttpClient\` ou um middleware do ASP.NET Core.

Quem monta o pipeline é o \`ChatClientBuilder\`. No código-fonte, o \`Build\` aplica as fábricas em ordem reversa, "so that the first factory added is the outermost". Em outras palavras, a primeira chamada \`Use*\` é a primeira camada que o pedido atravessa.

As camadas prontas:

- \`.UseOpenTelemetry()\`: spans e métricas que seguem as convenções do OpenTelemetry para IA generativa.
- \`.UseLogging()\`: escreve cada pedido e cada resposta num \`ILogger\`.
- \`.ConfigureOptions(o => ...)\`: preenche \`ChatOptions\` em toda chamada, por exemplo um \`ModelId\` padrão.
- Para criar a sua, herde de \`DelegatingChatClient\` ou passe um delegate a \`.Use(...)\`. A documentação mostra um limitador de taxa.

Uma telemetria por fora do laço de funções vê uma chamada por pergunta. Por dentro, vê cada ida ao modelo. Isso é consequência da ordem, e o laboratório mostra.`,
          goal: 'Faça o OpenTelemetry registrar um span para cada chamada ao modelo, com a pergunta respondida.',
          check: (s) => s.answered && s.modelCalls >= 2 && s.spans === s.modelCalls,
          solve: { answered: true, modelCalls: 2, spans: 2 },
          hint: 'Coloque .UseOpenTelemetry() depois de .UseFunctionInvocation().',
        },
        {
          title: 'Cache de respostas',
          text: `\`.UseDistributedCache(cache)\` adiciona um \`DistributedCachingChatClient\`. "When a novel chat history is submitted to the \`DistributedCachingChatClient\`, it forwards it to the underlying client and then caches the response before sending it back to the consumer." Quando o mesmo histórico volta, a camada responde do cache "rather than forwarding the request along the pipeline".

O código-fonte acrescenta dois detalhes:

- A chave do cache é o histórico **mais** as opções. A mesma pergunta com outras ferramentas ou outro modelo é outra chave.
- Com \`ConversationId\` preenchido, o cache é ignorado. O motivo está no comentário do código: o estado guardado no serviço pode mudar com o mesmo ID, então "we have to assume caching isn't valid".

A posição importa de novo. Por fora do laço de funções, uma pergunta repetida volta inteira do cache. Por dentro, cada ida ao modelo sai do cache, mas a função roda outra vez. Isso é bom se ela consulta um dado que muda, como a previsão do tempo, e ruim se ela é cara e estável. Essa leitura é nossa, a partir das duas regras.

Não confunda com o cache de prompt da aula de Claude Code: aquele fica no provedor e reaproveita o prefixo do prompt. Este guarda a resposta inteira na sua aplicação.`,
          goal: 'Mande a mesma pergunta duas vezes e faça a segunda não chamar nem o modelo nem a ferramenta.',
          check: (s) => s.repeatFree,
          solve: { repeatFree: true },
          hint: 'O cache precisa estar por fora do laço de funções.',
        },
      ],
    },
    {
      id: 'net-agentes',
      title: 'Agentes com o Microsoft Agent Framework',
      summary: 'AIAgent, ferramentas, sessões de conversa e aprovação humana, com o Claude por trás.',
      lab: { kind: 'meai', params: { pipeline: ['fn'] } },
      refs: ['maf-overview', 'maf-anthropic', 'maf-add-tools', 'maf-multiturn', 'maf-approval', 'claude-adaptive'],
      steps: [
        {
          title: 'O que o Agent Framework acrescenta',
          text: `O Microsoft Agent Framework fica uma camada acima do \`IChatClient\`. A visão geral lista quatro áreas:

- **Agentes**: "Individual agents that use LLMs to process inputs, call tools and MCP servers, and generate responses."
- **Harness Agent**: um agente pronto para tarefas longas, com planejamento, compactação de contexto e aprovação de ferramentas. É o assunto do módulo Harness, empacotado.
- **Workflows**: fluxos que ligam agentes e funções por caminhos explícitos. São os workflows da aula "Workflows ou agentes?".
- **Integrações**: provedores, ferramentas, memória e avaliação.

O tipo central é \`AIAgent\`, e \`RunAsync\` é o laço do agente. Com o Claude, o pacote é \`Microsoft.Agents.AI.Anthropic\` (ainda \`--prerelease\`):

\`\`\`csharp
AnthropicClient client = new() { ApiKey = apiKey };

AIAgent agent = client.AsAIAgent(
    model: "claude-sonnet-5-5",
    name: "Suporte",
    instructions: "Você responde dúvidas sobre pedidos.");

Console.WriteLine(await agent.RunAsync("Onde está o meu pedido 123?"));
\`\`\`

A página do provedor separa dois caminhos. Pelo \`AnthropicClient\`, o Agent Framework é dono do laço, das sessões e das ferramentas. Pelo Claude Agent SDK, "Claude's coding-agent runtime owns sessions, permissions, built-in file and shell tools, and MCP behavior."`,
          lab: null,
        },
        {
          title: 'Ferramentas e sessões',
          text: `Uma ferramenta é um método com \`[Description]\` nele e nos parâmetros, passado por \`AIFunctionFactory.Create\`. São os mesmos tipos da aula anterior:

\`\`\`csharp
[Description("Consulta o status de um pedido pelo número.")]
static string StatusDoPedido([Description("Número do pedido")] int numero)
    => numero == 123 ? "Saiu para entrega hoje." : "Pedido não encontrado.";

AIAgent agent = client.AsAIAgent(
    model: "claude-sonnet-5-5",
    instructions: "Você responde dúvidas sobre pedidos.",
    tools: [AIFunctionFactory.Create(StatusDoPedido)]);
\`\`\`

"The agent will automatically call your tool when relevant." Por baixo, quem executa é o mesmo cliente de chamada de função que você montou no laboratório.

Para lembrar da conversa, use uma sessão: "Use a session to maintain conversation context so the agent remembers what was said earlier."

\`\`\`csharp
AgentSession session = await agent.CreateSessionAsync();
await agent.RunAsync("Meu pedido é o 123.", session);
await agent.RunAsync("E quando chega?", session); // sabe que é o 123
\`\`\`

A página do provedor Anthropic traz um aviso de segurança que vale para qualquer agente: "Treat model or embedding output, and model-generated tool calls when supported, as untrusted application input."`,
          lab: null,
        },
        {
          title: 'Aprovação humana',
          text: `Para exigir aprovação, embrulhe a função: "This is done by wrapping the AIFunction instance in an ApprovalRequiredAIFunction instance."

\`\`\`csharp
AIFunction cancelar = new ApprovalRequiredAIFunction(
    AIFunctionFactory.Create(CancelarPedido));

AgentResponse r = await agent.RunAsync("Cancele o pedido 123.", session);
var pedido = r.Messages.SelectMany(m => m.Contents)
    .OfType<ToolApprovalRequestContent>().FirstOrDefault();

if (pedido is not null)
{
    bool ok = PerguntarAoUsuario(pedido); // sua interface
    var resposta = new ChatMessage(ChatRole.User, [pedido.CreateResponse(ok)]);
    r = await agent.RunAsync(resposta, session);
}
\`\`\`

A página de aprovação insiste: "remember to check for ToolApprovalRequestContent instances in the response, after each agent run, until all function calls have been approved or rejected." Na tabela do provedor Anthropic, a aprovação é "Provided by the function-invoking chat client; works with any function-tool call."

Isso coincide com o código-fonte do \`FunctionInvokingChatClient\`: em vez de executar uma \`ApprovalRequiredAIFunction\`, ele devolve um \`ToolApprovalRequestContent\`. Quando a resposta volta, ele executa a função ou não.`,
          goal: 'No laboratório, marque a ferramenta como ApprovalRequiredAIFunction, envie a pergunta, aprove o pedido e chegue à resposta.',
          check: (s) => s.approvedAnswer,
          solve: { approvedAnswer: true },
          hint: 'Negue também uma vez e compare o que o modelo responde.',
        },
        {
          title: 'Um cuidado com exemplos de raciocínio',
          text: `A mesma página do provedor Anthropic tem um exemplo de raciocínio estendido que configura um orçamento fixo de tokens de pensamento (\`budgetTokens\`). Na documentação do Claude, esse modo "is deprecated", e os modelos atuais usam o pensamento adaptativo, em que "the model evaluates each request and determines whether to think and how much".

A regra geral para este curso e para o seu código: quando um exemplo de framework e a documentação do provedor do modelo discordam sobre um parâmetro do modelo, vale a do provedor.`,
          lab: null,
        },
      ],
    },
    {
      id: 'net-rag',
      title: 'RAG em .NET: embeddings e VectorData',
      summary: 'IEmbeddingGenerator, coleções vetoriais com Microsoft.Extensions.VectorData e um provedor de contexto que busca antes de cada resposta.',
      lab: { kind: 'retrieval' },
      refs: ['ms-iembedding', 'ms-vectorstores', 'maf-rag', 'claude-embeddings'],
      steps: [
        {
          title: 'Embeddings com IEmbeddingGenerator',
          text: `\`IEmbeddingGenerator<TInput, TEmbedding>\` é a interface irmã do \`IChatClient\`. O caso comum é \`IEmbeddingGenerator<string, Embedding<float>>\`: entra texto, sai um vetor (\`embedding.Vector\`, um \`ReadOnlyMemory<float>\`).

Ela também aceita camadas: "\`Microsoft.Extensions.AI\` provides a delegating implementation for \`IEmbeddingGenerator\` for caching and telemetry." Cache de embeddings costuma valer a pena: o mesmo trecho de documento gera sempre o mesmo vetor com o mesmo modelo.

A documentação do Claude é direta: "Anthropic does not offer its own embedding model." Então, numa aplicação com o Claude, o \`IEmbeddingGenerator\` vem de outro provedor ou de um modelo local, e o \`IChatClient\` vem da Anthropic. As duas interfaces separadas deixam isso natural.`,
          lab: null,
        },
        {
          title: 'Coleções vetoriais com VectorData',
          text: `Dá para fazer busca vetorial direto pelo driver do banco: "To use vector search from .NET, you can use your regular database driver or SDK without requiring any additional library or API." O custo é código de baixo nível que não muda de banco. \`Microsoft.Extensions.VectorData\` é a camada comum: o registro é uma classe com atributos, e a coleção faz upsert e busca.

\`\`\`csharp
class Artigo
{
    [VectorStoreKey] public int Id { get; set; }
    [VectorStoreData] public string Titulo { get; set; } = "";
    [VectorStoreVector(dimensions: 1536)] public string Texto { get; set; } = "";
}

var store = new InMemoryVectorStore(new() { EmbeddingGenerator = embeddings });
var artigos = store.GetCollection<int, Artigo>("artigos");
await artigos.EnsureCollectionExistsAsync();
await artigos.UpsertAsync(new Artigo { Id = 1, Titulo = "Trocas", Texto = "..." });

await foreach (var r in artigos.SearchAsync("como trocar um produto?", top: 3))
    Console.WriteLine($"{r.Record.Titulo} ({r.Score})");
\`\`\`

O exemplo segue o da documentação, com os nomes trocados. Como o gerador de embeddings está configurado no store, a propriedade de texto marcada com \`[VectorStoreVector]\` vira vetor sozinha, e a busca aceita texto.

Os provedores (Postgres com pgvector, SQL Server, Qdrant, Redis, Azure AI Search e outros) implementam as mesmas classes abstratas, "so you can switch between them without changing your application logic". O store em memória serve para começar, mas a documentação avisa: "Avoid using the in-memory provider for integration testing, as behavior can differ from production databases."`,
          goal: 'Reveja no laboratório o que a busca do exemplo faz: troque para a busca só vetorial e compare com a por palavras.',
          check: (s) => s.mode === 'vetorial',
          solve: { mode: 'vetorial' },
          hint: 'A busca do VectorData é a vetorial. A híbrida e o reranking da aula de busca híbrida dependem do banco.',
        },
        {
          title: 'RAG no agente: TextSearchProvider',
          text: `No Agent Framework, "The TextSearchProvider class is an out-of-the-box implementation of a RAG context provider." Você entrega uma função que recebe a consulta e devolve trechos. Ela pode usar a coleção acima ou qualquer outra busca.

\`\`\`csharp
AIAgent agent = chatClient.AsAIAgent(new ChatClientAgentOptions
{
    ChatOptions = new() { Instructions = "Responda com base no contexto e cite a fonte." },
    AIContextProviders = [new TextSearchProvider(Buscar, new TextSearchProviderOptions
    {
        SearchTime = TextSearchProviderOptions.TextSearchBehavior.BeforeAIInvoke,
    })]
});
\`\`\`

Sobre quando buscar, a documentação diz: "There are two options, each time the agent is run, or on-demand via function calling." São as duas formas de RAG do curso: buscar sempre e pôr no contexto, ou dar ao modelo uma ferramenta de busca (RAG agêntico).

Para citações: "SourceName and SourceLink are optional, but if provided will be used by the agent to cite the source of the information". Preencha esses dois campos. Responder com a fonte é a melhor defesa contra alucinação que a aula de alucinação apresentou.`,
          lab: null,
        },
      ],
    },
    {
      id: 'net-mcp',
      title: 'Um servidor MCP em C#',
      summary: 'Os pacotes do SDK oficial, um servidor stdio com ferramentas por atributo, o transporte HTTP e um cliente que entrega as ferramentas a um IChatClient.',
      lab: { kind: 'mcp' },
      refs: ['csharp-sdk', 'csharp-sdk-start'],
      steps: [
        {
          title: 'Qual pacote',
          text: `O SDK oficial de MCP para .NET vem em três pacotes principais:

- **ModelContextProtocol.Core**: só cliente e APIs de servidor de baixo nível, com o mínimo de dependências.
- **ModelContextProtocol**: hosting, injeção de dependência e descoberta de ferramentas, prompts e recursos por atributo, para clientes e servidores stdio. Segundo o guia, "This is the right starting point for most projects."
- **ModelContextProtocol.AspNetCore**: servidores HTTP no ASP.NET Core.`,
          lab: null,
        },
        {
          title: 'Servidor stdio com ferramentas por atributo',
          text: `O servidor mínimo do guia, com uma ferramenta nossa no lugar do eco:

\`\`\`csharp
var builder = Host.CreateApplicationBuilder(args);
builder.Logging.AddConsole(o => o.LogToStandardErrorThreshold = LogLevel.Trace);

builder.Services
    .AddMcpServer()
    .WithStdioServerTransport()
    .WithToolsFromAssembly();

await builder.Build().RunAsync();

[McpServerToolType]
public static class PedidosTools
{
    [McpServerTool, Description("Consulta o status de um pedido pelo número.")]
    public static string StatusDoPedido(int numero) => $"Pedido {numero}: saiu para entrega.";
}
\`\`\`

\`WithToolsFromAssembly\` procura as classes com \`[McpServerToolType]\` e registra cada método \`[McpServerTool]\` como ferramenta. Prompts e recursos seguem o mesmo padrão, com \`[McpServerPromptType]\` e \`[McpServerResourceType]\`.

Repare na linha dos logs. O exemplo manda tudo para o stderr ("Configure all logs to go to stderr"), porque no transporte stdio o stdout carrega as mensagens do protocolo.

Por baixo, cliente e servidor trocam as mensagens JSON-RPC do módulo MCP, e o SDK cuida delas. Essa é uma simplificação nossa: o inspetor ao lado mostra a conversa que o SDK monta.`,
          goal: 'No inspetor, liste as ferramentas e chame uma: são as mensagens que ListToolsAsync e CallToolAsync enviam.',
          check: (s) => s.methods?.includes('tools/list') && s.methods?.includes('tools/call'),
          solve: { methods: ['tools/list', 'tools/call'] },
        },
        {
          title: 'HTTP: o mesmo servidor no ASP.NET Core',
          text: `Com \`ModelContextProtocol.AspNetCore\`, troque o transporte e mapeie o endpoint:

\`\`\`csharp
builder.Services.AddMcpServer()
    .WithHttpTransport(o => o.SessionMode = HttpServerSessionMode.Stateless)
    .WithToolsFromAssembly();

var app = builder.Build();
app.MapMcp();
\`\`\`

Sobre o modo sem estado, o comentário do guia diz: "Stateless mode is the default and recommended for servers that" não precisam de pedidos do servidor ao cliente, como sampling e elicitation. Isso combina com a versão 2026-07-28 do protocolo, vista no módulo MCP.

Dois cuidados de segurança do guia:

- **Host**: "ASP.NET Core's Kestrel server doesn't validate \`Host\` headers by default". Configure \`AllowedHosts\` com os nomes esperados, e não com o curinga. Num servidor local, isso protege contra DNS rebinding.
- **CORS**: só o habilite se quiser acesso a partir do navegador, com a política mais restrita possível.

Um servidor HTTP exposto também precisa de autorização. É a parte de OAuth da especificação, vista no módulo MCP.`,
          lab: null,
        },
        {
          title: 'O cliente: ferramentas MCP num IChatClient',
          text: `Do outro lado, \`McpClient.CreateAsync\` conecta a um servidor (stdio ou HTTP), e \`ListToolsAsync\` traz as ferramentas. "Clients can connect to any MCP server, not just ones created with this library."

O ponto que fecha a trilha: "\`McpClientTool\` inherits from \`AIFunction\`, so the tools returned by \`ListToolsAsync\` can be given directly to any \`IChatClient\`".

\`\`\`csharp
McpClient mcp = await McpClient.CreateAsync(new StdioClientTransport(new()
{
    Name = "Pedidos", Command = "dotnet", Arguments = ["run", "--project", "../Pedidos.Mcp"],
}));

IChatClient chat = new AnthropicClient().AsIChatClient("claude-sonnet-5-5")
    .AsBuilder().UseFunctionInvocation().Build();

var resposta = await chat.GetResponseAsync("Como está o pedido 123?",
    new() { Tools = [.. await mcp.ListToolsAsync()] });
\`\`\`

O \`UseFunctionInvocation\` da primeira aula executa as ferramentas MCP como executa qualquer \`AIFunction\`. A documentação do SDK da Anthropic mostra o mesmo padrão, conectado ao servidor MCP do Microsoft Learn.`,
          lab: null,
        },
      ],
    },
    {
      id: 'net-projeto',
      title: 'Projeto final: um agente de suporte em .NET',
      summary: 'Juntar tudo num agente com uma ferramenta, aprovação para ações que mudam dados, RAG pequeno, telemetria e evals, com os passos para verificar cada parte.',
      refs: ['maf-anthropic', 'maf-approval', 'maf-rag', 'ms-meai', 'ms-ichatclient', 'meai-builder-src', 'claude-embeddings', 'anthropic-evals', 'effective-agents'],
      steps: [
        {
          title: 'O que construir',
          text: `Um agente de suporte de uma loja (cenário nosso), numa aplicação de console ou numa API ASP.NET Core:

1. **Modelo**: \`AnthropicClient\` → \`AsIChatClient\`, com \`UseOpenTelemetry\` e \`UseLogging\`.
2. **Ferramenta de leitura**: \`StatusDoPedido(int numero)\`, sem aprovação.
3. **Ferramenta que muda dados**: \`CancelarPedido(int numero)\`, embrulhada em \`ApprovalRequiredAIFunction\`.
4. **RAG**: as políticas da loja (trocas, prazos, garantia) numa coleção do VectorData, ligadas por um \`TextSearchProvider\` com \`SourceName\` e \`SourceLink\`.
5. **Sessão**: uma \`AgentSession\` por conversa.
6. **Opcional**: as ferramentas de pedido num servidor MCP, consumidas pelo cliente da aula anterior.

Comece simples, como recomenda o artigo da Anthropic sobre agentes: "we recommend finding the simplest solution possible, and only increasing complexity when needed." Talvez um workflow fixo resolva. O agente se justifica quando a ordem dos passos depende da conversa.`,
          lab: null,
        },
        {
          title: 'Como verificar cada parte',
          text: `Um teste por parte, do mais barato ao mais caro:

- **Ferramentas**: são métodos C#, então ganham testes de unidade comuns, sem modelo.
- **Pipeline**: um \`IChatClient\` falso, que devolve um \`FunctionCallContent\` fixo, testa o laço e a aprovação sem rede. A interface existe para isso: a documentação cita "facilitates testing and mocking" entre os motivos para usar as abstrações.
- **Aprovação**: um teste que pede um cancelamento e confere que a resposta traz \`ToolApprovalRequestContent\` e que \`CancelarPedido\` não rodou.
- **RAG**: perguntas com resposta conhecida nas políticas. Confira se o trecho certo veio na busca e se a resposta cita a fonte.
- **Evals**: um conjunto de conversas reais ou plausíveis, avaliadas por código quando der e por modelo quando não der. O artigo de evals da Anthropic diz que "20-50 simple tasks drawn from real failures is a great start".
- **Telemetria**: rode uma conversa e confira no exportador os spans que a aula 1 previu para a ordem do seu pipeline.`,
          lab: null,
        },
        {
          title: 'Revisão',
          text: 'Antes de começar o projeto, confira as decisões.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Decisões do projeto',
              questions: [
                {
                  q: 'O ChatClientBuilder recebe .UseOpenTelemetry() e depois .UseFunctionInvocation(). Quantos spans uma pergunta que usa uma ferramenta gera?',
                  options: ['Um: a telemetria é a camada mais externa e vê uma chamada', 'Dois: um por ida ao modelo', 'Nenhum: a telemetria só vê ferramentas'],
                  answer: 0,
                  why: 'A primeira camada adicionada é a mais externa ("the first factory added is the outermost"). Por fora do laço de funções, ela vê a chamada inteira.',
                },
                {
                  q: 'CancelarPedido está embrulhada em ApprovalRequiredAIFunction. O que o agente devolve quando o modelo pede para cancelar?',
                  options: ['O pedido já cancelado', 'Um ToolApprovalRequestContent, que você responde com CreateResponse(true ou false)', 'Uma exceção'],
                  answer: 1,
                  why: 'A função não roda até a aprovação. Depois de cada execução do agente, confira se há pedidos de aprovação na resposta.',
                },
                {
                  q: 'Onde ficam o IChatClient e o IEmbeddingGenerator numa aplicação com o Claude?',
                  options: ['Os dois na Anthropic', 'O IChatClient na Anthropic e o IEmbeddingGenerator em outro provedor ou num modelo local', 'Os dois num modelo local'],
                  answer: 1,
                  why: 'A Anthropic não oferece um modelo próprio de embeddings. As duas interfaces separadas permitem combinar provedores.',
                },
                {
                  q: 'Para testar o laço de funções sem rede, o melhor é:',
                  options: ['Chamar a API com um prompt fixo', 'Um IChatClient falso que devolve um FunctionCallContent fixo', 'Desligar o UseFunctionInvocation'],
                  answer: 1,
                  why: 'A interface existe também para isso: "facilitates testing and mocking".',
                },
              ],
            },
          },
          goal: 'Acerte as quatro.',
          check: (s) => s.correct === s.total && s.total > 0,
          solve: { correct: 4, total: 4 },
        },
      ],
    },
  ],
};
