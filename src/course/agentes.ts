import type { Module } from './types';

export const M5: Module = {
  id: 'rag',
  n: 5,
  title: 'RAG: conhecimento sob demanda',
  tagline: 'Buscar a informação certa e colocá-la no contexto: chunking, busca híbrida, reranking e avaliação.',
  lessons: [
    {
      id: 'o-que-e-rag',
      title: 'O que é RAG',
      summary: 'Recuperar trechos relevantes e anexá-los ao prompt: o jeito mais barato de dar ao modelo dados privados e atuais.',
      lab: { kind: 'retrieval' },
      refs: ['p-rag', 'claude-halluc', 'llm-course'],
      steps: [
        {
          title: 'O problema',
          text: `O modelo não conhece a sua base de conhecimento, os seus tickets nem nada depois da data de corte. O paper que deu nome ao RAG aponta que, para modelos que guardam tudo nos parâmetros, "providing provenance for their decisions and updating their world knowledge remain open research problems". A alternativa: **buscar** os trechos relevantes na hora e colocá-los no contexto, combinando "parametric and non-parametric memory". É o *Retrieval-Augmented Generation*.

\`\`\`
indexação:  documentos → pedaços → embeddings → índice
consulta:   pergunta → busca → top-k pedaços → prompt → resposta com fontes
\`\`\``,
        },
        {
          title: 'Busca por palavras e por sentido',
          text: `O laboratório tem a central de ajuda de uma empresa fictícia. A primeira consulta, "como peço meu dinheiro de volta?", não tem nenhuma palavra em comum com "Política de reembolso" (o texto fala em "estorno").

Com **BM25** (busca por palavras), ela não acha. Troque para **vetorial**, que compara significado.`,
          goal: 'Encontre a política de reembolso para a primeira consulta usando busca vetorial.',
          check: (s) => s.mode === 'vetorial',
          solve: { mode: 'vetorial' },
        },
        {
          title: 'A resposta com fontes',
          text: `No prompt final, coloque os trechos entre tags, com id e título, e instrua: **responda só com base nos documentos; se não estiver lá, diga que não sabe; cite o id**. São três técnicas da página da documentação do Claude sobre alucinação: "Explicitly instruct Claude to only use information from provided documents and not its general knowledge", permitir dizer que não sabe e pedir citações, que tornam a resposta "auditable".

\`\`\`
<documentos>
<doc id="reembolso" titulo="Política de reembolso">…</doc>
</documentos>
Responda usando apenas os documentos e cite o id.
\`\`\``,
        },
      ],
    },
    {
      id: 'chunking',
      title: 'Chunking',
      summary: 'Como você quebra os documentos decide o que pode ser encontrado. Pedaço ruim, resposta ruim.',
      lab: { kind: 'chunking' },
      refs: ['contextual-retrieval', 'llm-course', 'fanout'],
      steps: [
        {
          title: 'Pedaços pequenos demais',
          text: `Documentos inteiros não cabem (nem convém) no contexto; o índice guarda **pedaços**, "usually no more than a few hundred tokens", como descreve a Anthropic. E "The choice of chunk size, chunk boundary, and chunk overlap can affect retrieval performance". Pedaço grande dilui o sentido e gasta contexto; pedaço pequeno perde o contexto ao redor.

No laboratório, a pergunta é sobre o telefone do plantão no fim de semana. Com pedaços de 16 palavras, "fins de semana" e o telefone caem em pedaços diferentes.`,
        },
        {
          title: 'Tamanho e sobreposição',
          text: `A correção mais simples é **sobreposição**: cada pedaço repete o final do anterior, então uma informação na fronteira aparece inteira em pelo menos um deles. Não há número universal: meça na sua base (aula seguinte).`,
          goal: 'Ainda no tamanho fixo, ajuste tamanho e sobreposição até a resposta vir completa.',
          check: (s) => s.strategy === 'fixo' && s.complete,
          solve: { strategy: 'fixo', complete: true },
        },
        {
          title: 'Respeitar a estrutura',
          text: `Melhor ainda é cortar onde o texto já se divide: **frases, parágrafos, seções**, cabeçalhos de markdown, funções num código. Experimente "por frase" e "por parágrafo".

Duas técnicas que ajudam muito:

1. **Contexto no pedaço**: o *Contextual Retrieval* da Anthropic faz isso "by prepending chunk-specific explanatory context to each chunk before embedding", com o contexto gerado por um LLM. No artigo, isso "can reduce the number of failed retrievals by 49%".
2. **Metadados** (recomendação nossa): data, produto, permissão. Permitem filtrar a busca e respeitar quem pode ver o quê.`,
        },
      ],
    },
    {
      id: 'busca-hibrida',
      title: 'Busca híbrida, reranking e avaliação',
      summary: 'Palavras e sentido se complementam. Combine os dois, reordene os melhores e meça com recall e MRR.',
      lab: { kind: 'retrieval' },
      refs: ['contextual-retrieval', 'azure-rrf', 'ragas', 'anthropic-evals', 'llm-course'],
      steps: [
        {
          title: 'Cada busca falha num caso',
          text: `Experimente a consulta "deu E-4012 na hora de pagar": a **vetorial** se perde, o **BM25** acha na hora. O artigo da Anthropic usa o mesmo tipo de exemplo, um código de erro: o modelo de embedding "might find content about error codes in general", enquanto o BM25 acha o código exato. Já "como peço meu dinheiro de volta" é o contrário.

Em produção você terá os dois tipos: perguntas em linguagem natural e códigos, nomes próprios, números de pedido.`,
        },
        {
          title: 'Fusão e reranking',
          text: `**Busca híbrida**: rode as duas e combine as listas. Um jeito comum é o **Reciprocal Rank Fusion**: cada documento soma 1/(k + posição) em cada lista. Na documentação do Azure AI Search: "Experiments show the algorithm performs best when you set k to a small value, such as 60." Como usa posições, não precisa calibrar escalas diferentes de score.

**Reranking**: pegue os primeiros e reordene com um modelo que lê consulta e documento **juntos**. É mais caro por par, por isso só nos finalistas. No artigo da Anthropic, contexto nos pedaços com reranking reduziu as falhas de busca "by 67%".`,
          goal: 'Combine busca híbrida com reranking até o MRR chegar a 0,9.',
          check: (s) => s.mode === 'hibrida' && s.rerank && s.mrr >= 0.9,
          solve: { mode: 'hibrida', rerank: true, mrr: 0.92 },
        },
        {
          title: 'Medir a busca',
          text: `Monte um conjunto de perguntas com o documento certo marcado e meça (a Anthropic usa recall@20 nos seus testes):

1. **recall@k**: em quantas perguntas o documento certo aparece entre os k primeiros. É o que importa se você coloca k pedaços no prompt.
2. **MRR**: média de 1/posição do primeiro acerto. Premia acertar no topo.

Mude o k e compare os modos. Toda mudança no chunking, no modelo de embedding ou nos pesos deve ser julgada por esses números, não por um exemplo.`,
          goal: 'Veja o recall com k = 3.',
          check: (s) => s.k === 3,
          solve: { k: 3 },
        },
        {
          title: 'Medir a resposta',
          text: `Busca boa não garante resposta boa. Avalie também a geração:

1. **Fidelidade**: cada afirmação da resposta está apoiada nos trechos recuperados?
2. **Relevância**: responde à pergunta feita?
3. **Citações**: apontam para o trecho certo?

Ferramentas como Ragas automatizam isso com LLM como juiz; a métrica de fidelidade "measures how factually consistent a response is with the retrieved context". Para começar, vale o conselho de evals da Anthropic: "20-50 simple tasks drawn from real failures is a great start".`,
        },
      ],
    },
  ],
};

export const M6: Module = {
  id: 'agentes',
  n: 6,
  title: 'Agentes',
  tagline: 'O laço de ferramentas, workflows vs. agentes, contexto, multiagentes e o humano no controle.',
  lessons: [
    {
      id: 'loop-agente',
      title: 'O laço do agente',
      summary: 'Um agente é um LLM usando ferramentas em laço, decidindo o próximo passo com base no que observa.',
      lab: { kind: 'agent', params: { task: 'cambio' } },
      refs: ['effective-agents', 'p-react', 'pg-react', 'ms-journey'],
      steps: [
        {
          title: 'Pensar, agir, observar',
          text: `Junte as peças dos módulos anteriores: um modelo, ferramentas, e um laço que repete enquanto o modelo pedir ferramentas. Isso é um **agente**: "They are typically just LLMs using tools based on environmental feedback in a loop." O padrão **ReAct** deixa o raciocínio explícito, intercalando pensamento e ação:

1. **Pensamento**: o que sei e o que falta.
2. **Ação**: chamar uma ferramenta.
3. **Observação**: o resultado entra no contexto.
4. Repete até poder dar a **resposta final**.

Avance passo a passo na tarefa de câmbio.`,
          goal: 'Conclua a tarefa "Conta + câmbio".',
          check: (s) => s.finished?.includes('cambio'),
          solve: { finished: ['cambio'] },
        },
        {
          title: 'O modelo decide o caminho',
          text: `Na tarefa "Busca + conta", ninguém programou "primeiro busque, depois calcule": o modelo decide com base no que observa. É isso que diferencia um agente de um script.

O preço dessa liberdade, em "Building effective agents": "The autonomous nature of agents means higher costs, and the potential for compounding errors." Por isso, coloque limites: "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control".`,
          goal: 'Conclua também a tarefa "Busca + conta".',
          check: (s) => s.finished?.includes('api'),
          solve: { finished: ['api'] },
        },
        {
          title: 'Ao vivo',
          text: `Se esta página estiver num visualizador do Claude, troque para **Claude ao vivo**: as mesmas ferramentas (calculadora, busca na documentação, câmbio, e-mail) rodam no seu navegador, e o Claude decide quais chamar. Compare a trilha dele com o roteiro.

Coisas para procurar nas trilhas (lista nossa): **inventar** o resultado de uma ação que não fez, **concordar** com uma premissa errada do usuário, planos impossíveis, e dar a tarefa por concluída sem verificar.`,
        },
      ],
    },
    {
      id: 'workflows',
      title: 'Workflows ou agentes?',
      summary: 'Comece pelo mais simples que resolve. Cinco padrões de workflow cobrem a maior parte dos casos antes de precisar de autonomia.',
      lab: { kind: 'patterns' },
      refs: ['effective-agents', 'ms-meai', 'ms-journey'],
      steps: [
        {
          title: 'Caminho fixo ou caminho decidido',
          text: `As definições de "Building effective agents": "Workflows are systems where LLMs and tools are orchestrated through predefined code paths." Agentes são sistemas em que os LLMs dirigem o próprio processo e o uso de ferramentas.

A recomendação: "we recommend finding the simplest solution possible, and only increasing complexity when needed." E: "For many applications, however, optimizing single LLM calls with retrieval and in-context examples is usually enough." Workflows para tarefas bem definidas; agentes quando é preciso flexibilidade e decisão do modelo.

Rode os padrões no laboratório.`,
          goal: 'Execute pelo menos 3 padrões.',
          check: (s) => s.seen?.length >= 3,
          solve: { seen: ['chain', 'route', 'parallel'] },
        },
        {
          title: 'Os cinco padrões',
          text: `1. **Encadeamento**: etapas em sequência com *gates* em código.
2. **Roteamento**: classifica e manda para o tratamento especializado.
3. **Paralelização**: subtarefas simultâneas, ou votação.
4. **Orquestrador e trabalhadores**: um LLM decide as subtarefas na hora.
5. **Avaliador e otimizador**: gera, critica e refina em laço.

Eles se combinam: um roteador pode mandar para um agente só os casos difíceis.`,
          goal: 'Execute todos os padrões, incluindo o agente autônomo.',
          check: (s) => s.seen?.length >= 6,
          solve: { seen: ['chain', 'route', 'parallel', 'orch', 'evalopt', 'agent'] },
        },
        {
          title: 'Frameworks',
          text: `Microsoft Agent Framework (.NET e Python), Claude Agent SDK, LangGraph e outros dão laço, ferramentas, memória e orquestração prontos. O alerta do artigo: "they often create extra layers of abstraction that can obscure the underlying prompts and responses, making them harder to debug". Entenda o laço cru primeiro (você já entende) e use o framework sabendo o que ele faz por baixo.

No ecossistema .NET, o pacote \`Microsoft.Extensions.AI.Abstractions\` define o \`IChatClient\`: "Any .NET library that provides an LLM client can implement the IChatClient interface to enable seamless integration with consuming code."`,
        },
      ],
    },
    {
      id: 'contexto-agentes',
      title: 'Engenharia de contexto',
      summary: 'Agentes longos enchem o contexto de resultados de ferramentas. Decida o que fica, o que sai e o que vai para a memória.',
      lab: { kind: 'contextmgmt' },
      refs: ['context-eng', 'ms-journey'],
      steps: [
        {
          title: 'O contexto acaba',
          text: `Um agente de 30 turnos, cada um com um resultado de ferramenta de alguns milhares de tokens, estoura qualquer janela, e bem antes disso já está lento, caro e distraído.

Engenharia de contexto é escolher, a cada chamada, "the smallest set of high-signal tokens that maximize the likelihood of your desired outcome". Veja no gráfico a estratégia "nada" estourar a janela (o cenário de 30 turnos é exemplo nosso).`,
        },
        {
          title: 'Estratégias',
          text: `1. **Janela deslizante**: só os últimos N turnos. Simples, mas esquece instruções do começo (a estratégia mais ingênua, para comparação).
2. **Limpar resultados de ferramentas** antigos: "One of the safest lightest touch forms of compaction is tool result clearing".
3. **Compactação**: "Compaction is the practice of taking a conversation nearing the context window limit, summarizing its contents, and reinitiating a new context window with the summary."
4. **Memória externa**: o artigo chama de *structured note-taking*: o agente anota o que importa fora da janela e consulta quando precisa.

Arraste o turno e acompanhe quais fatos continuam acessíveis.`,
          goal: 'Ache uma estratégia que nunca estoura a janela e lembra dos 4 fatos no fim.',
          check: (s) => s.strategy !== 'nada' && !s.overflow && s.allFacts,
          solve: { strategy: 'memoria', overflow: false, allFacts: true },
        },
        {
          title: 'Contexto também é o que entra',
          text: `Não é só cortar: é escolher bem o que carregar. Em vez de despejar documentos no começo, dê ao agente ferramentas para **buscar na hora**: é a abordagem *just in time* do artigo: "Rather than pre-processing all relevant data up front", o agente carrega dados quando precisa. Listar arquivos, ler um, procurar, como você faria.

System prompt também é contexto: "System prompts should be extremely clear and use simple, direct language that presents ideas at the right altitude for the agent", nem lógica frágil escrita no prompt, nem orientação vaga demais.`,
        },
      ],
    },
    {
      id: 'multiagentes',
      title: 'Multiagentes e A2A',
      summary: 'Subagentes com contexto limpo, agentes como ferramentas e o protocolo A2A para agentes de sistemas diferentes.',
      lab: { kind: 'multiagent' },
      refs: ['context-eng', 'multiagent-research', 'a2a', 'a2a-spec', 'ms-journey'],
      steps: [
        {
          title: 'Por que dividir',
          text: `Um **subagente** é um agente chamado por outro, com contexto próprio e limpo. Na descrição da Anthropic, cada subagente "might explore extensively, using tens of thousands of tokens or more, but returns only a condensed, distilled summary of its work (often 1,000-2,000 tokens)". O orquestrador nunca vê o ruído.

Também se usa **agente como ferramenta**: o orquestrador vê o subagente como mais uma ferramenta com nome, descrição e input (é como o laboratório modela).

Compare as duas arquiteturas no laboratório.`,
          goal: 'Compare as duas arquiteturas.',
          check: (s) => s.seenSingle && s.seenMulti,
          solve: { seenSingle: true, seenMulti: true },
        },
        {
          title: 'O custo',
          text: `Multiagentes gastam **mais tokens**. No sistema de pesquisa da Anthropic: "agents typically use about 4× more tokens than chat interactions, and multi-agent systems use about 15× more tokens than chats." E adicionam pontos de falha: instruções ambíguas para o subagente, resumos que perdem o detalhe crucial, trabalho duplicado.

Onde valem a pena: "multi-agent research systems excel especially for breadth-first queries that involve pursuing multiple independent directions simultaneously". Onde não: "some domains that require all agents to share the same context or involve many dependencies between agents are not a good fit".`,
        },
        {
          title: 'A2A: agentes de sistemas diferentes',
          text: `Quando o outro agente é de outro time, outra empresa, outra stack, você não compartilha prompt nem ferramentas. O protocolo **A2A** (Agent2Agent) padroniza a comunicação "between independent, potentially opaque AI agent systems":

1. **Agent Card**: "A JSON metadata document published by an A2A Server, describing its identity, capabilities, skills, service endpoint, and authentication requirements."
2. **Tarefas** com ciclo de vida: na especificação atual os estados se chamam \`TASK_STATE_SUBMITTED\`, \`TASK_STATE_WORKING\`, \`TASK_STATE_INPUT_REQUIRED\`, \`TASK_STATE_COMPLETED\` e outros; o laboratório usa os nomes curtos.
3. **Mensagens** e **artefatos**, feitos de partes (texto, arquivos, dados estruturados).

"A2A and MCP are complementary protocols": o MCP padroniza como agentes usam ferramentas e dados; o A2A, como agentes falam com agentes.`,
          goal: 'Abra a aba A2A e percorra o ciclo da tarefa até "completed".',
          check: (s) => s.seenA2A && s.a2aStep >= 3,
          solve: { seenA2A: true, a2aStep: 3 },
        },
      ],
    },
    {
      id: 'humano-no-loop',
      title: 'Humano no controle e middleware',
      summary: 'Aprovação de ações, camadas de proteção em volta do modelo, e por que isso fica no código, não no prompt.',
      lab: { kind: 'agent', params: { task: 'email' } },
      refs: ['maf-middleware', 'maf-tools', 'cc-security', 'owasp'],
      steps: [
        {
          title: 'Aprovação humana',
          text: `Algumas ações têm efeito no mundo e não têm volta: enviar, pagar, apagar, publicar. Para elas, o laço do agente **pausa** e pede aprovação, mostrando exatamente o que será executado.

Avance a tarefa. Experimente aprovar e, depois de reiniciar, recusar.`,
          goal: 'Conclua a tarefa do e-mail aprovando o envio.',
          check: (s) => s.finished?.includes('email') && s.approvals >= 1,
          solve: { finished: ['email'], approvals: 1 },
        },
        {
          title: 'Recusar também é resposta',
          text: `Quando você recusa, a ferramenta **não roda** e o agente recebe um resultado dizendo isso, para explicar e propor alternativa. Ele não deve tentar de novo por conta própria.

Cuidado com a **fadiga de aprovação**: se tudo pede confirmação, as pessoas aprovam sem ler. A documentação de segurança do Claude Code trata disso como "Prompt fatigue mitigation", liberando comandos seguros frequentes. Peça só no que é irreversível ou caro, e mostre o essencial (destinatário, valor, o que muda).`,
          goal: 'Reinicie e recuse o envio.',
          check: (s) => s.denials >= 1,
          solve: { denials: 1 },
        },
        {
          title: 'Middleware',
          lab: { kind: 'guardrails' },
          text: `Em volta da chamada ao modelo e de cada ferramenta, você empilha **middlewares**, como no pipeline do ASP.NET Core. No Microsoft Agent Framework: "Middleware in Agent Framework provides a powerful way to intercept, modify, and enhance agent interactions at various stages of execution." E a aprovação de ferramentas é recurso do próprio framework: "Tool Approval is a framework feature that lets you gate tool invocations through a human-in-the-loop decision".

Exemplos: log e tracing, limites de custo e de turnos, redação de dados pessoais, moderação, aprovação de ferramentas, validação da saída. Ligue as camadas no laboratório.`,
          goal: 'Proteja o CPF e exija aprovação para ações irreversíveis.',
          check: (s) => s.pii && s.approval,
          solve: { pii: true, approval: true },
        },
      ],
    },
  ],
};
