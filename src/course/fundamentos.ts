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

Gerar uma resposta é repetir isso em laço: prever, escolher um token, anexar ao texto, prever de novo. É por isso que respostas aparecem "digitando".

O laboratório ao lado é um modelo de brinquedo: ele só conta quais palavras vieram depois de quais num corpus pequeno. Um LLM de verdade troca a contagem por uma rede neural com bilhões de parâmetros, mas a interface é a mesma.`,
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

Um LLM moderno olha o contexto inteiro, de milhares a mais de um milhão de tokens, usando **atenção** para decidir o que importa (módulo Por dentro do Transformer). Mas vale a regra: **o modelo não tem memória fora do contexto**. Se a informação não está no prompt nem foi aprendida no treino, ele não sabe.`,
        },
        {
          title: 'Por que ele "sabe" coisas, e por que inventa',
          text: `Para prever bem o próximo token em trilhões de textos, a rede precisa comprimir padrões de gramática, fatos, estilos e raciocínios nos seus **parâmetros**. Esse "conhecimento" é estatístico: o modelo produz o que é **plausível**, não o que foi checado.

Daí vem a **alucinação**: uma continuação fluente e errada. E a data de corte: o que aconteceu depois do treino não está nos parâmetros. As duas soluções que vamos estudar são colocar a informação no contexto (RAG, ferramentas) e verificar a saída (evals).`,
        },
      ],
    },
    {
      id: 'tokens',
      title: 'Tokens e tokenização',
      summary: 'O modelo não lê letras nem palavras: lê tokens. Isso explica o preço, o limite de contexto e alguns erros curiosos.',
      lab: { kind: 'tokenizer' },
      refs: ['ms-fund', 'hf-course', 'karpathy-gpt'],
      steps: [
        {
          title: 'Pedaços de texto viram números',
          text: `Antes de entrar no modelo, o texto passa por um **tokenizador**, que o quebra em pedaços de um vocabulário fixo (tipicamente de 50 mil a 200 mil tokens) e troca cada pedaço por um **id**.

Palavras comuns viram um token só. Palavras raras, nomes e números viram vários. Em inglês, uma regra prática é **1 token ≈ ¾ de palavra**; em português costuma ser um pouco mais.

Ligue "mostrar ids" no laboratório: é só isso que a rede recebe.`,
        },
        {
          title: 'Como o vocabulário é aprendido: BPE',
          text: `O algoritmo mais usado é o **Byte Pair Encoding**. Começa com caracteres (ou bytes) e, a cada rodada, junta o **par vizinho mais frequente** do corpus num token novo. Depois de dezenas de milhares de *merges*, sílabas e palavras inteiras viram tokens.

Nosso tokenizador foi treinado com um parágrafo em português. Arraste o controle de merges e veja os pedaços crescerem.`,
          goal: 'Coloque os merges em 0: cada caractere vira um token.',
          check: (s) => s.merges === 0,
          solve: { merges: 0 },
        },
        {
          title: 'Por que isso importa no dia a dia',
          text: `1. **Preço e limite** são em tokens, não em palavras ou caracteres.
2. **Letras são invisíveis**: o modelo vê "morango" como um ou dois ids, então contar letras ou inverter palavras é difícil para ele.
3. **Números** são quebrados de jeitos estranhos, o que atrapalha a aritmética. Para contas, use uma ferramenta (módulo Ferramentas).
4. **Idiomas e código**: o que o tokenizador viu menos no treino gasta mais tokens. Aqui o efeito aparece ao contrário (treinamos em português, então inglês sai caro), mas nos modelos comerciais o inglês costuma ser o mais barato.`,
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
      refs: ['pg', 'ms-fund', 'fanout'],
      steps: [
        {
          title: 'Logits e softmax',
          text: `A última camada do modelo produz um número por token do vocabulário: o **logit**. A função **softmax** transforma esses números em probabilidades que somam 1, exagerando as diferenças (exponencial).

O laboratório mostra os 10 candidatos mais prováveis para "O céu está ___". "azul" lidera, mas "crocante" também tem uma probabilidade, minúscula.`,
        },
        {
          title: 'Temperatura',
          text: `A **temperatura** divide os logits antes do softmax:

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
          text: `Mesmo com temperatura moderada, sortear de 100 mil tokens deixa passar lixo de vez em quando. Dois cortes resolvem:

1. **top-k**: só os *k* mais prováveis concorrem.
2. **top-p** (*nucleus*): só o menor grupo cuja probabilidade somada chega a *p*. Adapta-se sozinho: se o modelo está confiante, sobram poucos candidatos.

Depois do corte, as probabilidades são renormalizadas.`,
          goal: 'Com temperatura acima de 0, deixe exatamente 3 candidatos usando top-k.',
          check: (s) => s.kept === 3 && s.topK === 3 && s.temperature > 0,
          solve: { kept: 3, topK: 3, temperature: 1 },
        },
        {
          title: 'O que usar na prática',
          text: `Para **extração, classificação, código e agentes**, use temperatura baixa (0 a 0,3): você quer consistência. Para **brainstorm e texto criativo**, mais alta. Ajuste **um parâmetro por vez**, temperatura *ou* top-p, não os dois juntos.

Atenção: alguns modelos, principalmente com raciocínio estendido ligado, fixam ou limitam esses parâmetros. E temperatura 0 reduz, mas nem sempre elimina, a variação entre chamadas.`,
        },
      ],
    },
    {
      id: 'contexto',
      title: 'Janela de contexto e custo',
      summary: 'Tudo o que o modelo vê numa chamada cabe numa janela finita, e cada token custa. Planeje o orçamento.',
      lab: { kind: 'context' },
      refs: ['ms-fund', 'context-eng', 'academy'],
      steps: [
        {
          title: 'O que entra numa chamada',
          text: `A API é **sem estado**: a cada chamada você manda tudo de novo. A janela de contexto precisa acomodar:

1. **system prompt** com as instruções;
2. **definições de ferramentas** (sim, elas ocupam tokens);
3. **histórico** da conversa;
4. **documentos** recuperados (RAG) ou anexados;
5. **espaço para a resposta** (o \`max_tokens\`).

Janelas atuais vão de dezenas de milhares a mais de um milhão de tokens.`,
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
          text: `O preço é por milhão de tokens, separado em **entrada** e **saída**, e a saída costuma custar várias vezes mais. Como tudo é reenviado a cada turno, um chat longo fica mais caro a cada mensagem.

Duas alavancas que veremos depois: **cache de prompt** (o prefixo repetido sai bem mais barato) e **escolher o modelo certo** para cada etapa.`,
        },
        {
          title: 'Caber não é o mesmo que funcionar bem',
          text: `Quanto mais cheio o contexto, mais difícil para o modelo achar o detalhe que importa: informações no meio de contextos longos tendem a ser usadas pior, e a qualidade cai devagar (*context rot*).

Trate o contexto como um recurso escasso: **o menor conjunto de tokens de alto sinal** que resolve a tarefa. Esse é o tema da engenharia de contexto, no módulo de agentes.`,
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
          text: `1. **Pré-treino**: prever o próximo token em trilhões de tokens. Sai um *modelo base*, que só continua texto.
2. **SFT** (ajuste supervisionado): exemplos de instrução e resposta no formato de chat. Ele aprende a responder.
3. **Preferência** (RLHF, DPO): pares "A é melhor que B" ensinam o que é uma resposta útil, honesta e segura.
4. **RL com recompensas verificáveis**: problemas com resposta checável (testes, matemática) ensinam a raciocinar antes de responder.

Percorra as fases no laboratório e compare as respostas.`,
          goal: 'Veja a resposta das 4 fases.',
          check: (s) => s.visited >= 4,
          solve: { visited: 4 },
        },
        {
          title: 'Template de chat',
          text: `Para o modelo, uma conversa é só texto com marcadores especiais: algo como \`<|system|>...<|user|>...<|assistant|>\`. O SFT ensina esse formato. Quando você chama uma API com \`messages\`, ela monta o template por você.

Por isso o **system prompt** pesa: ele vem primeiro e foi treinado para definir o comportamento.`,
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
      refs: ['fanout', 'illustrated', '3b1b'],
      steps: [
        {
          title: 'De id para vetor',
          text: `A primeira camada de um transformer é uma tabela: para cada id de token, um vetor de milhares de números (o **embedding**). Esses números começam aleatórios e o treino os ajusta até que tokens usados em contextos parecidos fiquem **próximos**.

No laboratório, os vetores têm só 6 dimensões e com nome (realeza, masculino, animal…). Em modelos reais são milhares, sem nome nenhum.`,
        },
        {
          title: 'Similaridade de cosseno',
          text: `Para comparar dois vetores, olhamos o **ângulo** entre eles: o cosseno é 1 se apontam na mesma direção e 0 se não têm nada a ver.

Clique em duas palavras no gráfico.`,
          goal: 'Encontre duas palavras diferentes com similaridade de 0,95 ou mais.',
          check: (s) => s.pair?.[0] !== s.pair?.[1] && s.sim >= 0.95,
          solve: { pair: ['GPU', 'computador'], sim: 0.99 },
        },
        {
          title: 'Aritmética de significado',
          text: `Se "rei − homem" captura a ideia de realeza sem o masculino, somar "mulher" deveria cair perto de "rainha". Em embeddings reais isso funciona de forma aproximada; no nosso, funciona bem porque os eixos foram desenhados para isso.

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
      refs: ['p-attention', 'illustrated', 'fanout', '3b1b'],
      steps: [
        {
          title: 'Perguntar, comparar, misturar',
          text: `Cada token produz três vetores: **query** (o que procuro), **key** (o que ofereço) e **value** (o que entrego). A query de um token é comparada com a key de todos os outros (produto escalar); o softmax transforma as comparações em pesos; a saída é a média dos values ponderada por esses pesos.

Atenção(Q, K, V) = softmax(Q·Kᵀ / √d) · V

Assim "ele" pode puxar informação de "gato", que está cinco palavras antes.`,
          goal: 'Na cabeça de correferência, selecione "ele" e veja para quem ele olha.',
          check: (s) => s.head === 'coref' && s.selectedToken === 'ele' && s.topTarget === 'gato',
          solve: { head: 'coref', selectedToken: 'ele', topTarget: 'gato' },
        },
        {
          title: 'Máscara causal',
          text: `Um modelo que gera texto não pode olhar o futuro: na hora de prever o token 5, os tokens 6 em diante ainda não existem. A **máscara causal** zera esses pesos (células vermelhas).

Desligue a máscara: os primeiros tokens passam a enxergar o fim da frase (as células vermelhas ganham peso). Modelos só-encoder (como BERT, usados para embeddings e classificação) funcionam assim, sem máscara.`,
        },
        {
          title: 'Várias cabeças',
          text: `Uma camada tem dezenas de **cabeças** de atenção em paralelo, cada uma com suas próprias matrizes Q, K e V. Cada cabeça pode se especializar: uma olha o token anterior, outra resolve pronomes, outra liga verbos a sujeitos. As saídas são concatenadas.

As nossas três cabeças foram escritas à mão para ficarem legíveis; em modelos treinados os papéis emergem sozinhos e quase nunca são tão limpos.`,
          goal: 'Olhe as três cabeças: selecione a de "verbo → sujeito/lugar".',
          check: (s) => s.head === 'syntax',
          solve: { head: 'syntax' },
        },
        {
          title: 'O custo da atenção',
          text: `Cada token compara com todos os anteriores: o custo cresce com o **quadrado** do tamanho da sequência. É por isso que contextos longos custam caro e por que existem otimizações como FlashAttention, atenção esparsa e cache KV (módulo Treinar, adaptar e acelerar).`,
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
          text: `Um LLM moderno é um transformer **só-decoder**: uma pilha de blocos iguais. Clique em cada bloco do laboratório para ver o que faz e a forma do tensor que passa por ele.`,
          goal: 'Percorra todos os blocos, do token à amostragem.',
          check: (s) => s.maxStep >= s.last,
          solve: { maxStep: 9, last: 9 },
        },
        {
          title: 'O fluxo residual',
          text: `Repare nas **somas residuais**: cada bloco lê o vetor, calcula algo e **soma** ao vetor original, em vez de substituí-lo. Dá para pensar num "fluxo" de informação que atravessa a pilha, com cada camada escrevendo e lendo nele. Isso facilita treinar redes com dezenas de camadas.

A atenção move informação **entre** tokens; o MLP processa cada token **sozinho**, e é onde fica boa parte do conhecimento factual.`,
        },
        {
          title: 'Onde moram os parâmetros',
          text: `Troque o tamanho do modelo. Quase todos os parâmetros estão nas matrizes de atenção e do MLP de cada camada; o MLP sozinho costuma ser dois terços. A tabela de embeddings pesa mais em modelos pequenos, por causa do vocabulário grande.

"70B" quer dizer 70 bilhões desses números. Em 16 bits, 140 GB só para guardar os pesos.`,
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
      refs: ['ms-fund', 'fanout', 'llm-course'],
      steps: [
        {
          title: 'Duas fases',
          text: `1. **Prefill**: o prompt inteiro passa pela rede de uma vez, em paralelo. É limitado por **computação** e define o *tempo até o primeiro token* (TTFT).
2. **Decode**: a partir daí, um token por passo, cada passo dependendo do anterior. É limitado por **memória** (ler os pesos inteiros a cada token) e define os *tokens por segundo*.

Aumente o prompt e veja o TTFT subir; aumente a saída e veja o tempo total crescer.`,
        },
        {
          title: 'O cache KV',
          text: `As keys e values de tokens que já passaram não mudam. Então guardamos esses vetores (**cache KV**) e, a cada passo, calculamos só os do token novo.

Sem cache, cada token novo recalcula todo o contexto: o trabalho explode. O preço do cache é **memória**: ele cresce com camadas × cabeças KV × tamanho do contexto × tamanho do lote. Truques como GQA (grupos de cabeças compartilhando K e V) existem para encolhê-lo.`,
          goal: 'Compare: veja os números com o cache ligado e desligado.',
          check: (s) => s.seenOn && s.seenOff,
          solve: { seenOn: true, seenOff: true },
        },
        {
          title: 'O que isso muda no seu produto',
          text: `1. Prompts longos atrasam o **primeiro token**; respostas longas atrasam o **fim**. Faça streaming para o usuário ver progresso.
2. O **cache de prompt** das APIs reaproveita o prefill de um prefixo repetido (system prompt, documentos): mais barato e mais rápido.
3. Peça respostas curtas quando puder: tokens de saída custam tempo e dinheiro.`,
        },
      ],
    },
  ],
};
