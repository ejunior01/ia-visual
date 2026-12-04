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
      refs: ['p-rag', 'academy', 'llm-course'],
      steps: [
        {
          title: 'O problema',
          text: `O modelo não conhece a sua base de conhecimento, os seus tickets nem nada depois da data de corte. Fine-tuning é caro e ruim para fatos que mudam. A alternativa: **buscar** os trechos relevantes na hora e colocá-los no contexto. É o *Retrieval-Augmented Generation*.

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
          text: `No prompt final, coloque os trechos entre tags, com id e título, e instrua: **responda só com base nos documentos; se não estiver lá, diga que não sabe; cite o id**. Isso reduz alucinação e deixa o usuário conferir.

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
      refs: ['fanout', 'llm-course', 'academy'],
      steps: [
        {
          title: 'Pedaços pequenos demais',
          text: `Documentos inteiros não cabem (nem convém) no contexto; o índice guarda **pedaços**. Pedaço grande dilui o sentido e gasta contexto; pedaço pequeno perde o contexto ao redor.

No laboratório, a pergunta é sobre o telefone do plantão no fim de semana. Com pedaços de 16 palavras, "fins de semana" e o telefone caem em pedaços diferentes.`,
        },
        {
          title: 'Tamanho e sobreposição',
          text: `A correção mais simples é **sobreposição**: cada pedaço repete o final do anterior, então uma informação na fronteira aparece inteira em pelo menos um deles. Tamanhos típicos de produção: algumas centenas de tokens com 10% a 20% de sobreposição.`,
          goal: 'Ainda no tamanho fixo, ajuste tamanho e sobreposição até a resposta vir completa.',
          check: (s) => s.strategy === 'fixo' && s.complete,
          solve: { strategy: 'fixo', complete: true },
        },
        {
          title: 'Respeitar a estrutura',
          text: `Melhor ainda é cortar onde o texto já se divide: **frases, parágrafos, seções**, cabeçalhos de markdown, funções num código. Experimente "por frase" e "por parágrafo".

Duas técnicas que ajudam muito:

1. **Contexto no pedaço**: prefixar cada pedaço com título do documento e seção (ou um resumo curto gerado por LLM) antes de indexar.
2. **Metadados**: data, produto, permissão. Permitem filtrar antes de buscar e respeitar quem pode ver o quê.`,
        },
      ],
    },
    {
      id: 'busca-hibrida',
      title: 'Busca híbrida, reranking e avaliação',
      summary: 'Palavras e sentido se complementam. Combine os dois, reordene os melhores e meça com recall e MRR.',
      lab: { kind: 'retrieval' },
      refs: ['llm-course', 'fanout', 'academy'],
      steps: [
        {
          title: 'Cada busca falha num caso',
          text: `Experimente a consulta "deu E-4012 na hora de pagar": a **vetorial** se perde (o código não significa nada para ela), o **BM25** acha na hora. Já "como peço meu dinheiro de volta" é o contrário.

Em produção você terá os dois tipos: perguntas em linguagem natural e códigos, nomes próprios, números de pedido.`,
        },
        {
          title: 'Fusão e reranking',
          text: `**Busca híbrida**: rode as duas e combine as listas. O jeito mais comum é o **Reciprocal Rank Fusion**: cada documento soma 1/(60 + posição) em cada lista. Não precisa calibrar escalas diferentes de score.

**Reranking**: pegue os ~20 primeiros e reordene com um modelo que lê consulta e documento **juntos** (cross-encoder ou um LLM). É mais caro por par, por isso só nos finalistas, mas é bem mais preciso que comparar vetores separados.`,
          goal: 'Combine busca híbrida com reranking até o MRR chegar a 0,9.',
          check: (s) => s.mode === 'hibrida' && s.rerank && s.mrr >= 0.9,
          solve: { mode: 'hibrida', rerank: true, mrr: 0.92 },
        },
        {
          title: 'Medir a busca',
          text: `Monte um conjunto de perguntas com o documento certo marcado e meça:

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

Ferramentas como Ragas automatizam isso com LLM como juiz. Comece com 30 a 50 perguntas reais, revisadas por alguém do domínio.`,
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
          text: `Junte as peças dos módulos anteriores: um modelo, ferramentas, e um laço que repete enquanto o modelo pedir ferramentas. Isso é um **agente**. O padrão **ReAct** deixa o raciocínio explícito:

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

O preço dessa liberdade: mais chamadas (custo e latência), caminhos imprevisíveis e erros que se acumulam. Por isso, **limites** (máximo de passos, de custo, de tempo) não são opcionais.`,
          goal: 'Conclua também a tarefa "Busca + conta".',
          check: (s) => s.finished?.includes('api'),
          solve: { finished: ['api'] },
        },
        {
          title: 'Ao vivo',
          text: `Se esta página estiver num visualizador do Claude, troque para **Claude ao vivo**: as mesmas ferramentas (calculadora, busca na documentação, câmbio, e-mail) rodam no seu navegador, e o Claude decide quais chamar. Compare a trilha dele com o roteiro.

Falhas típicas de agentes, para você procurar nas trilhas: **inventar** o resultado de uma ação que não fez, **concordar** com uma premissa errada do usuário, planos impossíveis, e dar a tarefa por concluída sem verificar.`,
        },
      ],
    },
    {
      id: 'workflows',
      title: 'Workflows ou agentes?',
      summary: 'Comece pelo mais simples que resolve. Cinco padrões de workflow cobrem a maior parte dos casos antes de precisar de autonomia.',
      lab: { kind: 'patterns' },
      refs: ['effective-agents', 'ms-journey', 'academy'],
      steps: [
        {
          title: 'Caminho fixo ou caminho decidido',
          text: `**Workflow**: o código define o caminho, e os LLMs executam etapas. **Agente**: o LLM define o caminho.

Workflows são mais previsíveis, baratos e testáveis. A recomendação da Anthropic em "Building effective agents" é começar com uma chamada só bem feita (com RAG e ferramentas), depois workflows, e partir para agentes só quando o caminho realmente não dá para prever.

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
          text: `Microsoft Agent Framework (.NET e Python), Claude Agent SDK, LangGraph e outros dão laço, ferramentas, memória e orquestração prontos. Ajudam, mas escondem os prompts e as mensagens. Entenda o laço cru primeiro (você já entende) e use o framework sabendo o que ele faz por baixo.

No ecossistema .NET, \`Microsoft.Extensions.AI\` dá uma abstração comum de \`IChatClient\` sobre vários provedores, e o Agent Framework constrói agentes e workflows sobre ela.`,
        },
      ],
    },
    {
      id: 'contexto-agentes',
      title: 'Engenharia de contexto',
      summary: 'Agentes longos enchem o contexto de resultados de ferramentas. Decida o que fica, o que sai e o que vai para a memória.',
      lab: { kind: 'contextmgmt' },
      refs: ['context-eng', 'ms-journey', 'fanout'],
      steps: [
        {
          title: 'O contexto acaba',
          text: `Um agente de 30 turnos, cada um com um resultado de ferramenta de alguns milhares de tokens, estoura qualquer janela, e bem antes disso já está lento, caro e distraído.

Engenharia de contexto é escolher, a cada chamada, **o menor conjunto de tokens de alto sinal**. Veja no gráfico a estratégia "nada" estourar a janela.`,
        },
        {
          title: 'Estratégias',
          text: `1. **Janela deslizante**: só os últimos N turnos. Simples, mas esquece instruções do começo.
2. **Limpar resultados de ferramentas** antigos: o maior desperdício costuma ser JSON que já foi usado.
3. **Compactação**: perto do limite, resumir a conversa e recomeçar do resumo, mantendo decisões, pendências e fatos.
4. **Memória externa**: o agente anota o que importa num arquivo ou banco e consulta quando precisa.

Arraste o turno e acompanhe quais fatos continuam acessíveis.`,
          goal: 'Ache uma estratégia que nunca estoura a janela e lembra dos 4 fatos no fim.',
          check: (s) => s.strategy !== 'nada' && !s.overflow && s.allFacts,
          solve: { strategy: 'memoria', overflow: false, allFacts: true },
        },
        {
          title: 'Contexto também é o que entra',
          text: `Não é só cortar: é escolher bem o que carregar. Em vez de despejar 50 documentos no começo, dê ao agente ferramentas para **buscar na hora** (*just in time*): listar arquivos, ler um, procurar. Ele carrega só o que precisa, como você faria.

System prompt também é contexto: instruções claras, na altura certa (nem regras frágeis demais, nem vagas demais), e ferramentas sem sobreposição.`,
        },
      ],
    },
    {
      id: 'multiagentes',
      title: 'Multiagentes e A2A',
      summary: 'Subagentes com contexto limpo, agentes como ferramentas e o protocolo A2A para agentes de sistemas diferentes.',
      lab: { kind: 'multiagent' },
      refs: ['context-eng', 'a2a', 'ms-journey', 'academy'],
      steps: [
        {
          title: 'Por que dividir',
          text: `Um **subagente** é um agente chamado por outro, com contexto próprio e limpo. Ele explora, lê dezenas de páginas e devolve só um **resumo**. O orquestrador nunca vê o ruído.

Também se usa **agente como ferramenta**: o orquestrador vê o subagente como mais uma ferramenta com nome, descrição e input.

Compare as duas arquiteturas no laboratório.`,
          goal: 'Compare as duas arquiteturas.',
          check: (s) => s.seenSingle && s.seenMulti,
          solve: { seenSingle: true, seenMulti: true },
        },
        {
          title: 'O custo',
          text: `Multiagentes gastam **mais tokens no total** (cada um tem seu system prompt e repete parte do contexto) e adicionam pontos de falha: instruções ambíguas para o subagente, resumos que perdem o detalhe crucial, trabalho duplicado.

Valem a pena em tarefas **amplas e paralelizáveis** (pesquisa, análise de muitos arquivos). Para tarefas sequenciais e muito acopladas, um agente só com boa engenharia de contexto costuma ir melhor.`,
        },
        {
          title: 'A2A: agentes de sistemas diferentes',
          text: `Quando o outro agente é de outro time, outra empresa, outra stack, você não compartilha prompt nem ferramentas. O protocolo **A2A** (Agent2Agent) padroniza isso:

1. **Agent Card**: um JSON público com nome, endereço, capacidades e skills do agente.
2. **Tarefas** com ciclo de vida (submitted, working, input-required, completed…).
3. **Mensagens** e **artefatos** com partes de texto, dados ou arquivos.

MCP liga agente a ferramentas; A2A liga agente a agente.`,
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
      refs: ['ms-journey', 'effective-agents', 'owasp'],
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

Cuidado com a **fadiga de aprovação**: se tudo pede confirmação, as pessoas aprovam sem ler. Peça só no que é irreversível ou caro, e mostre o essencial (destinatário, valor, o que muda).`,
          goal: 'Reinicie e recuse o envio.',
          check: (s) => s.denials >= 1,
          solve: { denials: 1 },
        },
        {
          title: 'Middleware',
          lab: { kind: 'guardrails' },
          text: `Em volta da chamada ao modelo e de cada ferramenta, você empilha **middlewares**, como no pipeline do ASP.NET Core: cada camada vê a requisição na ida e a resposta na volta.

Exemplos: log e tracing, limites de custo e de turnos, redação de dados pessoais, moderação, aprovação de ferramentas, validação da saída. Ligue as camadas no laboratório.`,
          goal: 'Proteja o CPF e exija aprovação para ações irreversíveis.',
          check: (s) => s.pii && s.approval,
          solve: { pii: true, approval: true },
        },
      ],
    },
  ],
};
