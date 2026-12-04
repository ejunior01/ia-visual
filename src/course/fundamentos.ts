import type { Module } from './types';

export const M1: Module = {
  id: 'fundamentos',
  n: 1,
  title: 'Fundamentos de LLMs',
  tagline: 'O que um modelo de linguagem realmente faz: tokens, probabilidades, contexto e treino.',
  lessons: [
    {
      id: 'o-que-e-llm',
      title: 'O que é um LLM',
      summary: 'Um LLM é uma função que recebe texto e devolve a probabilidade de cada próximo token. Todo o resto é construído em cima disso.',
      lab: { kind: 'nexttoken' },
      refs: ['ms-fund', 'karpathy-intro', 'llm-course'],
      steps: [
        {
          title: 'Um autocompletar gigante',
          text: `Um **modelo de linguagem** faz uma coisa só: olha o texto até aqui e devolve uma **distribuição de probabilidade** para o próximo pedaço de texto (o *token*).

Na descrição da Microsoft: "The model processes all input tokens and produces a probability distribution over its vocabulary". Gerar uma resposta é repetir isso em laço: escolher um token, anexar ao texto, prever de novo, até um token de parada ou o limite de tamanho. É por isso que respostas aparecem "digitando".

O laboratório ao lado é um modelo de brinquedo: ele só conta quais palavras vieram depois de quais num corpus pequeno. Um LLM de verdade troca a contagem por uma rede neural com "billions of numerical parameters learned during training", mas a interface é a mesma: texto entra, probabilidades saem.`,
          goal: 'Gere uma frase até o ponto final, clicando nas barras ou em "mais provável".',
          check: (s) => !!s.finished,
          solve: { finished: true },
        },
        {
          title: 'Escolher não é só pegar o maior',
          text: `Se sempre pegarmos o token mais provável (*greedy*), a saída é previsível e às vezes repetitiva. Por isso, normalmente se **sorteia** de acordo com as probabilidades: um token com 30% sai em cerca de 3 de cada 10 sorteios.

É a mesma pergunta gerando respostas diferentes. Não é defeito, é amostragem; a aula de amostragem mostra como controlar isso.`,
          goal: 'Use "sortear pela probabilidade" pelo menos 3 vezes e compare com "mais provável".',
          check: (s) => s.sampled >= 3,
          solve: { sampled: 3 },
        },
        {
          title: 'Contexto é tudo o que ele vê',
          text: `Nosso brinquedo olha só as **2 últimas palavras** (um trigrama). Repare no texto em cima das barras: quando ele não tem dados para essas duas, recua para uma só.

Um LLM moderno olha o contexto inteiro ("Modern models offer context windows from 4K to over 1M tokens"), usando **atenção** para decidir o que importa (módulo Por dentro do Transformer). Mas vale a regra: **o modelo não tem memória fora do contexto**. "Each API call is stateless. The model doesn't remember previous conversations unless you include them in the context window."`,
        },
        {
          title: 'Por que ele "sabe" coisas, e por que inventa',
          text: `Prevendo o próximo token em quantidades enormes de texto, o modelo "learns language structure and world knowledge", guardados nos **parâmetros**. Esse conhecimento é estatístico: o modelo produz o que é **plausível**, não o que foi checado. Na tabela de limitações da Microsoft, o modelo produz "plausible-sounding text rather than retrieving verified facts".

Daí vem a **alucinação** ("LLMs can generate confident but factually incorrect responses."). E a data de corte: "The model's training data has a cutoff date." As duas soluções que vamos estudar são colocar a informação no contexto (RAG, ferramentas) e verificar a saída (evals).`,
        },
      ],
    },
    {
      id: 'tokens',
      title: 'Tokens e tokenização',
      summary: 'O modelo não lê letras nem palavras: lê tokens. Isso explica o preço, o limite de contexto e alguns erros curiosos.',
      lab: { kind: 'tokenizer' },
      refs: ['ms-fund', 'hf-bpe', 'minbpe', 'claude-models'],
      steps: [
        {
          title: 'Pedaços de texto viram números',
          text: `Antes de entrar no modelo, o texto passa por um **tokenizador**, que o quebra em "sub-word units from a fixed vocabulary" e troca cada pedaço por um **id**.

Palavras comuns viram um token só; outras se partem em vários. A regra prática da Microsoft: "A rough rule of thumb: 1 token ≈ ¾ of a word in English." A proporção muda com o tokenizador: a documentação do Claude diz que, no tokenizador atual, "1M tokens is roughly 555k words", e que modelos anteriores cabiam cerca de 750 mil palavras em 1M de tokens.

Ligue "mostrar ids" no laboratório: é só isso que a rede recebe.`,
        },
        {
          title: 'Como o vocabulário é aprendido: BPE',
          text: `Um algoritmo muito usado é o **Byte-Pair Encoding** (BPE). Começa com um vocabulário de caracteres e, a cada rodada, procura "the most frequent pair of existing tokens" e o junta num token novo (um *merge*), repetindo "until the desired vocabulary size is reached". Os primeiros merges criam pedaços de duas letras; depois, sílabas e palavras inteiras.

Nosso tokenizador foi treinado com um parágrafo em português. Arraste o controle de merges e veja os pedaços crescerem.`,
          goal: 'Coloque os merges em 0: cada caractere vira um token.',
          check: (s) => s.merges === 0,
          solve: { merges: 0 },
        },
        {
          title: 'Por que isso importa no dia a dia',
          text: `1. **Preço e limite** são em tokens, não em palavras ou caracteres.
2. **Letras são invisíveis**: o modelo vê "morango" como um ou dois ids. Na aula de Andrej Karpathy sobre tokenizadores: "Why can't LLM spell words? **Tokenization**."
3. **Números** são quebrados de jeitos inconsistentes ("the number 127 is a single token of three characters, but the number 677 because two tokens"), o que atrapalha a aritmética. Para contas, use uma ferramenta (módulo Ferramentas).
4. **Idiomas**: "Why is LLM worse at non-English languages (e.g. Japanese)? **Tokenization**." O que o tokenizador viu menos no treino se parte em mais pedaços. No nosso laboratório o efeito aparece ao contrário, porque treinamos o tokenizador em português.`,
          goal: 'Ache um texto que gaste 2 ou mais tokens por palavra (dica: experimente os exemplos).',
          check: (s) => s.perWord >= 2,
          solve: { perWord: 2.5 },
        },
      ],
    },
    {
      id: 'amostragem',
      title: 'Amostragem: temperatura, top-k e top-p',
      summary: 'Como a distribuição de probabilidades vira uma escolha, e quais botões controlam criatividade e previsibilidade.',
      lab: { kind: 'sampling' },
      refs: ['pg-settings', 'ms-fund', 'illustrated', 'p-nucleus', 'claude-opus-migr', 'claude-sonnet-migr'],
      steps: [
        {
          title: 'Logits e softmax',
          text: `A última camada do modelo projeta o vetor final num "logits vector", com um número (um *score*) por token do vocabulário. A **softmax** transforma esses números em probabilidades que somam 1 (Jay Alammar, The Illustrated Transformer).

O laboratório mostra os 10 candidatos mais prováveis para "O céu está ___". "azul" lidera, mas "crocante" também tem uma probabilidade, minúscula.`,
        },
        {
          title: 'Temperatura',
          text: `A **temperatura** controla o quanto o sorteio arrisca: "the lower the temperature, the more deterministic the results in the sense that the highest probable next token is always picked" (Prompt Engineering Guide). No laboratório ela divide os logits antes da softmax, que é a definição usual:

1. **T < 1** deixa a distribuição mais pontuda: o favorito domina.
2. **T > 1** achata: candidatos improváveis ganham chance.
3. **T = 0** é o caso limite: sempre o mais provável (*greedy*).

Observe a **entropia**: quanto maior, mais "em dúvida" está a escolha.`,
          goal: 'Deixe a geração determinística.',
          check: (s) => s.temperature === 0,
          solve: { temperature: 0 },
        },
        {
          title: 'Cortando a cauda: top-k e top-p',
          text: `Sortear do vocabulário inteiro deixa passar, de vez em quando, um token da cauda improvável. Dois cortes limitam isso:

1. **top-k**: só os *k* mais prováveis concorrem.
2. **top-p** (*nucleus sampling*): "only the tokens comprising the top_p probability mass are considered". O paper que propôs a técnica fala em amostrar do "dynamic nucleus of the probability distribution": se o modelo está confiante, sobram poucos candidatos.

Depois do corte, as probabilidades são renormalizadas.`,
          goal: 'Com temperatura acima de 0, deixe exatamente 3 candidatos usando top-k.',
          check: (s) => s.kept === 3 && s.topK === 3 && s.temperature > 0,
          solve: { kept: 3, topK: 3, temperature: 1 },
        },
        {
          title: 'O que usar na prática',
          text: `Onde esses parâmetros existem, a Microsoft recomenda: "For agent applications, lower temperatures (0–0.3) are typically preferred for reliable, consistent behavior. Higher temperatures (0.7–1.0) suit creative tasks." E o Prompt Engineering Guide: "The general recommendation is to alter temperature or Top P but not both."

Dois avisos com fonte:

1. **Nem todo modelo aceita**. Nos guias de migração dos modelos Claude 5.5: "Omit \`temperature\`, \`top_p\`, and \`top_k\`. Use prompting to guide the model's behavior." No Sonnet 5.5, "Sampling parameters return an error." Ali o controle passa a ser o prompt.
2. **Temperatura 0 não garante a mesma saída**: "Even at temperature 0, LLMs are not fully deterministic."`,
        },
      ],
    },
    {
      id: 'contexto',
      title: 'Janela de contexto e custo',
      summary: 'Tudo o que o modelo vê numa chamada cabe numa janela finita, e cada token custa. Planeje o orçamento.',
      lab: { kind: 'context' },
      refs: ['ms-fund', 'claude-pricing', 'p-lostmid', 'context-eng'],
      steps: [
        {
          title: 'O que entra numa chamada',
          text: `A API é **sem estado** ("This stateless request-response pattern is the foundation that agents build upon."): a cada chamada você manda tudo de novo. A janela de contexto precisa acomodar:

1. **system prompt** com as instruções;
2. **definições de ferramentas** (sim, elas ocupam tokens: a tabela de preços do Claude lista os "Tool use system prompt tokens" de cada modelo);
3. **histórico** da conversa;
4. **documentos** recuperados (RAG) ou anexados;
5. **espaço para a resposta** (o \`max_tokens\`).

"Everything must fit: your prompt, the conversation history, any injected context, and the tokens the model is generating as its response."`,
        },
        {
          title: 'Fazer caber',
          text: `Quando não cabe, você precisa escolher o que sai: resumir o histórico, recuperar menos documentos, encurtar o system prompt. Lembre que a resposta **também** precisa caber.`,
          goal: 'Escolha a janela de 32k e faça tudo caber, reservando pelo menos 4k para a resposta.',
          check: (s) => s.window === 32000 && !s.overflow && s.output >= 4000,
          solve: { window: 32000, overflow: false, output: 4000 },
          hint: 'Os documentos são o maior bloco. Quantos você realmente precisa?',
        },
        {
          title: 'Custo',
          text: `O preço é por milhão de tokens, separado em **entrada** e **saída**. Na tabela do Claude a saída custa mais que a entrada; no Sonnet 5, por exemplo, "$2/$10 per million input/output token". Como tudo é reenviado a cada turno, um chat longo fica mais caro a cada mensagem.

Duas alavancas que veremos depois: **cache de prompt** (na mesma tabela, a leitura do cache custa "0.1x" do preço base de entrada) e **escolher o modelo certo** para cada etapa.`,
        },
        {
          title: 'Caber não é o mesmo que funcionar bem',
          text: `Quanto mais cheio o contexto, mais difícil achar o detalhe que importa. O paper *Lost in the Middle* mediu: "performance is often highest when relevant information occurs at the beginning or end of the input context, and significantly degrades when models must access relevant information in the middle of long contexts". A Anthropic chama o efeito geral de *context rot*: "as the number of tokens in the context window increases, the model's ability to accurately recall information from that context decreases."

Trate o contexto como um recurso escasso: "the smallest possible set of high-signal tokens that maximize the likelihood of some desired outcome". Esse é o tema da engenharia de contexto, no módulo de agentes.`,
        },
      ],
    },
    {
      id: 'treino',
      title: 'Como um LLM é treinado',
      summary: 'Pré-treino, ajuste por instrução, preferência e RL com recompensas verificáveis: cada fase muda o comportamento.',
      lab: { kind: 'training' },
      refs: ['ms-fund', 'llm-course', 'karpathy-intro'],
      steps: [
        {
          title: 'Quatro fases',
          text: `A divisão segue a página da Microsoft:

1. **Pré-treino**: prever o próximo token em grandes volumes de texto. Sai um *modelo base*: "A base model is essentially a text-completion engine."
2. **SFT** (ajuste supervisionado): conversas de exemplo escritas por pessoas. "SFT teaches the model the role of a helpful assistant."
3. **Preferência** (RLHF; o DPO é uma alternativa, módulo Treinar, adaptar e acelerar): "human raters compare pairs of model responses and indicate which is better". Funciona onde não há uma resposta única certa.
4. **RL para raciocínio**: o modelo aprende a gerar uma cadeia de raciocínio antes de responder. "This approach usually works in verifiable domains, such as mathematics, logic, and coding."

Percorra as fases no laboratório e compare as respostas.`,
          goal: 'Veja a resposta das 4 fases.',
          check: (s) => s.visited >= 4,
          solve: { visited: 4 },
        },
        {
          title: 'Template de chat',
          text: `Para o modelo, uma conversa é só texto: as mensagens "are converted into a format that may look like \`<system>...</system><user>...</user><assistant>\`", que depois é tokenizado. Quando você chama uma API com \`messages\`, ela monta esse texto por você; o formato exato muda de modelo para modelo.

O papel do **system prompt**, na mesma página: "Sets the model's behavior, persona, and constraints".`,
        },
        {
          title: 'Verificação',
          text: 'Quatro perguntas para fechar o módulo. Errou? A explicação aparece logo abaixo da resposta.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Fundamentos',
              questions: [
                { q: 'O modelo responde coisas diferentes para o mesmo prompt. A causa mais provável é:', options: ['um bug no modelo', 'a amostragem com temperatura acima de 0', 'o modelo aprendendo com a conversa'], answer: 1, why: 'O modelo devolve probabilidades; sortear delas varia a saída. Ele não aprende durante a conversa.' },
                { q: 'Por que contar letras de uma palavra é difícil para um LLM?', options: ['ele vê tokens, não letras', 'a temperatura está alta', 'a janela de contexto é pequena'], answer: 0, why: 'Uma palavra pode ser um único token: as letras nem aparecem para a rede.' },
                { q: 'Um modelo base (só pré-treino) recebe "Qual a capital da França?". O mais provável é:', options: ['responder "Paris" educadamente', 'continuar o texto, por exemplo com mais perguntas de prova', 'recusar'], answer: 1, why: 'Responder em formato de assistente vem do SFT; o modelo base só continua texto.' },
                { q: 'Sua chamada tem 120k de entrada e max_tokens de 16k numa janela de 128k. O que acontece?', options: ['funciona', 'não cabe: entrada + saída passam da janela', 'a API corta a resposta para 8k sem avisar'], answer: 1, why: 'Entrada e espaço de saída dividem a mesma janela.' },
              ],
            },
          },
          goal: 'Acerte as 4 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 4, total: 4 },
        },
      ],
    },
  ],
};

export const M2: Module = {
  id: 'transformer',
  n: 2,
  title: 'Por dentro do Transformer',
  tagline: 'Embeddings, atenção, a pilha de blocos e o que acontece na inferência.',
  lessons: [
    {
      id: 'embeddings',
      title: 'Embeddings: significado como geometria',
      summary: 'Cada token vira um vetor. Direções no espaço carregam significado, e é isso que permite busca semântica.',
      lab: { kind: 'embeddings' },
      refs: ['illustrated', '3b1b-gpt', 'fanout'],
      steps: [
        {
          title: 'De id para vetor',
          text: `A primeira camada de um transformer é uma tabela: para cada id de token, um vetor de números, o **embedding** (no Transformer original, "Each word is embedded into a vector of size 512"). Os valores são aprendidos no treino, e o resultado, nas palavras do 3Blue1Brown: "words with similar meanings tend to land on vectors close to each other in that space".

No laboratório, os vetores têm só 6 dimensões e com nome (realeza, masculino, animal…), desenhadas por nós para ficarem legíveis. Em modelos reais as dimensões são centenas ou milhares, sem nome nenhum.`,
        },
        {
          title: 'Similaridade de cosseno',
          text: `Para comparar dois vetores, olhamos o **ângulo** entre eles: o cosseno é 1 se apontam na mesma direção, 0 se são perpendiculares e −1 se opostos. Na prática, quanto mais perto de 1, mais parecido o sentido.

Clique em duas palavras no gráfico.`,
          goal: 'Encontre duas palavras diferentes com similaridade de 0,95 ou mais.',
          check: (s) => s.pair?.[0] !== s.pair?.[1] && s.sim >= 0.95,
          solve: { pair: ['GPU', 'computador'], sim: 0.99 },
        },
        {
          title: 'Aritmética de significado',
          text: `O exemplo clássico, como o 3Blue1Brown descreve: a diferença entre "mulher" e "homem" é um vetor, e "This difference is quite similar to the difference between king and queen". Então rei − homem + mulher cai perto de rainha. Em embeddings reais isso funciona de forma aproximada; no nosso, funciona bem porque os eixos foram desenhados para isso.

Altere a fórmula.`,
          goal: 'Monte uma analogia cujo resultado seja "rainha".',
          check: (s) => s.analogy === 'rainha',
          solve: { analogy: 'rainha' },
        },
        {
          title: 'Por que isso importa para você',
          text: `Modelos de **embedding** separados (que transformam frases inteiras em um vetor) são a base da **busca semântica**: "como peço meu dinheiro de volta" fica perto de "política de reembolso" mesmo sem palavras em comum. É o que veremos no módulo de RAG, com bancos vetoriais.`,
        },
      ],
    },
    {
      id: 'atencao',
      title: 'Atenção',
      summary: 'O mecanismo que deixa cada token buscar informação nos outros. O coração do transformer.',
      lab: { kind: 'attention' },
      refs: ['p-attention', 'illustrated', 'p-bert', 'p-flash', '3b1b'],
      steps: [
        {
          title: 'Perguntar, comparar, misturar',
          text: `Cada token produz três vetores: **query** (o que procuro), **key** (o que ofereço) e **value** (o que entrego). A query de um token é comparada com a key de todos os outros (produto escalar); o softmax transforma as comparações em pesos; a saída é a média dos values ponderada por esses pesos.

Atenção(Q, K, V) = softmax(Q·Kᵀ / √d) · V  (a fórmula do paper *Attention Is All You Need*)

O exemplo do Illustrated Transformer: em "The animal didn't cross the street because it was too tired", a atenção é o que liga "it" a "animal". No laboratório, "ele" puxa informação de "gato", cinco palavras antes.`,
          goal: 'Na cabeça de correferência, selecione "ele" e veja para quem ele olha.',
          check: (s) => s.head === 'coref' && s.selectedToken === 'ele' && s.topTarget === 'gato',
          solve: { head: 'coref', selectedToken: 'ele', topTarget: 'gato' },
        },
        {
          title: 'Máscara causal',
          text: `Um modelo que gera texto não pode olhar o futuro: na hora de prever o token 5, os tokens 6 em diante ainda não existem. A **máscara causal** zera esses pesos (células vermelhas): no Illustrated Transformer, isso é feito "by masking future positions" antes da softmax.

Desligue a máscara: os primeiros tokens passam a enxergar o fim da frase. É o que faz o BERT, que condiciona "on both left and right context in all layers" e é usado em tarefas de entendimento, como classificação.`,
        },
        {
          title: 'Várias cabeças',
          text: `Uma camada tem várias **cabeças** de atenção em paralelo (8 no Transformer original), cada uma com suas próprias matrizes Q, K e V; as saídas são concatenadas. Os autores observaram que "Not only do individual attention heads clearly learn to perform different tasks, many appear to exhibit behavior related to the syntactic and semantic structure of the sentences."

As nossas três cabeças foram escritas à mão para ficarem legíveis; em modelos treinados os papéis emergem do treino e quase nunca são tão limpos.`,
          goal: 'Olhe as três cabeças: selecione a de "verbo → sujeito/lugar".',
          check: (s) => s.head === 'syntax',
          solve: { head: 'syntax' },
        },
        {
          title: 'O custo da atenção',
          text: `Cada token compara com todos os anteriores: n tokens fazem da ordem de n² comparações. O paper do FlashAttention resume: "the time and memory complexity of self-attention are quadratic in sequence length". É por isso que contextos longos custam caro e por que existem otimizações como FlashAttention, atenção esparsa e cache KV (módulo Treinar, adaptar e acelerar).`,
        },
      ],
    },
    {
      id: 'arquitetura',
      title: 'A arquitetura, bloco a bloco',
      summary: 'Embedding, N blocos de atenção + MLP com conexões residuais, e uma projeção de volta para o vocabulário.',
      lab: { kind: 'transformer' },
      refs: ['illustrated', 'karpathy-gpt', 'llm-course', 'p-attention'],
      steps: [
        {
          title: 'O caminho de um token',
          text: `Um LLM moderno é um transformer **só-decoder**: o LLM Course fala da evolução "from encoder-decoder Transformers to decoder-only architectures like GPT, which form the basis of modern LLMs". É uma pilha de blocos iguais. Clique em cada bloco do laboratório para ver o que faz e a forma do tensor que passa por ele.`,
          goal: 'Percorra todos os blocos, do token à amostragem.',
          check: (s) => s.maxStep >= s.last,
          solve: { maxStep: 9, last: 9 },
        },
        {
          title: 'O fluxo residual',
          text: `Repare nas **somas residuais**: cada sub-bloco calcula algo e **soma** ao vetor que recebeu, em vez de substituí-lo. No paper: "We employ a residual connection [11] around each of the two sub-layers, followed by layer normalization". Dá para pensar num fluxo de informação que atravessa a pilha, com cada camada lendo e escrevendo nele (uma imagem, não um termo do paper).

A atenção move informação **entre** tokens; o MLP (a rede *feed-forward*) "is applied to each position separately and identically", ou seja, processa cada token **sozinho**.`,
        },
        {
          title: 'Onde moram os parâmetros',
          text: `Troque o tamanho do modelo. Quase todos os parâmetros estão nas matrizes de atenção e do MLP de cada camada. Conta nossa com as dimensões do paper (camada interna do MLP = 4 × d, 2048 contra 512): o MLP tem 8d² parâmetros por camada e a atenção 4d², então o MLP fica com cerca de dois terços. A tabela de embeddings (vocabulário × d) pesa proporcionalmente mais nos modelos pequenos do laboratório.

"70B" quer dizer 70 bilhões desses números. Em 16 bits (2 bytes cada), 140 GB só para guardar os pesos.`,
          goal: 'Veja a configuração do modelo de 70B.',
          check: (s) => s.size === '70B',
          solve: { size: '70B' },
        },
      ],
    },
    {
      id: 'inferencia',
      title: 'Inferência: prefill, decode e cache KV',
      summary: 'Por que o primeiro token demora, por que os seguintes saem num ritmo constante, e o que o cache KV economiza.',
      lab: { kind: 'inference' },
      refs: ['ms-fund', 'p-paged', 'p-gqa', 'claude-pricing'],
      steps: [
        {
          title: 'Duas fases',
          text: `A Microsoft descreve as duas fases assim: o prefill "processes all input tokens"; o decode "processes one token at a time using the cache".

1. **Prefill**: o prompt inteiro passa pela rede de uma vez. Define o *tempo até o primeiro token* (TTFT).
2. **Decode**: um token por passo, cada passo dependendo do anterior: "Each token requires a full forward pass through the model." Define os *tokens por segundo*.

Aumente o prompt e veja o TTFT subir; aumente a saída e veja o tempo total crescer.`,
        },
        {
          title: 'O cache KV',
          text: `As keys e values de tokens que já passaram não mudam. Então guardamos esses vetores (**cache KV**) e, a cada passo, calculamos só os do token novo.

Sem cache, cada token novo recalcula todo o contexto. O preço do cache é **memória**; o paper do vLLM diz que ela "is huge and grows and shrinks dynamically". A conta do tamanho: camadas × cabeças de K e V × dimensão por cabeça × tamanho do contexto × tamanho do lote × 2 (K e V). O **GQA** encolhe o cache usando "an intermediate (more than one, less than number of query heads) number of key-value heads".`,
          goal: 'Compare: veja os números com o cache ligado e desligado.',
          check: (s) => s.seenOn && s.seenOff,
          solve: { seenOn: true, seenOff: true },
        },
        {
          title: 'O que isso muda no seu produto',
          text: `1. Prompts longos atrasam o **primeiro token**; respostas longas atrasam o **fim**: "longer responses take proportionally longer to generate". Faça streaming para o usuário ver progresso.
2. O **cache de prompt** das APIs reaproveita o processamento de um prefixo repetido (system prompt, documentos); no Claude, a leitura do cache custa "0.1x" do preço de entrada.
3. Peça respostas curtas quando puder: tokens de saída custam tempo e dinheiro.`,
        },
      ],
    },
  ],
};
