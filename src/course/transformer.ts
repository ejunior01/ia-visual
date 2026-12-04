import type { ModuleDef } from './types';

/** Figura interativa embutida no texto (ver Rich e src/figures). */
const fig = (name: string, params?: Record<string, unknown>) => '```fig\n' + name + (params ? '\n' + JSON.stringify(params) : '') + '\n```';
/** Bloco de código ou de fórmula. */
const code = (lang: string, body: string) => '```' + lang + '\n' + body + '\n```';

/**
 * M2 aprofundado (piloto do formato novo). Fontes lidas em dezembro de 2026; cada citação entre aspas está na fonte da aula
 * (npm run check:quotes). Exemplos numéricos sem fonte são nossos e estão marcados no texto ou na legenda da figura.
 */
export const M2: ModuleDef = {
  id: 'transformer',
  title: 'Por dentro do Transformer',
  tagline: 'Embeddings, posição, atenção, o bloco, mistura de especialistas e o que acontece na inferência, com as contas.',
  lessons: [
    // ------------------------------------------------------------------ embeddings
    {
      id: 'embeddings',
      title: 'Embeddings: significado como geometria',
      summary: 'Cada token vira um vetor numa tabela aprendida. Direções nesse espaço carregam significado, o contexto refina o vetor camada a camada e, no fim, o vetor volta a ser uma palavra.',
      lab: { kind: 'embeddings' },
      refs: ['3b1b-gpt', 'illustrated', 'p-attention', 'fanout'],
      steps: [
        {
          title: 'Do token para o vetor: uma consulta numa tabela',
          text: `O tokenizador (módulo 1) transforma o texto numa lista de ids. A primeira coisa que o transformer faz com cada id é **buscar uma linha numa tabela**: a matriz de embeddings, com uma linha por token do vocabulário e uma coluna por dimensão. No paper original: "we use learned embeddings to convert the input tokens and output tokens to vectors", com 512 dimensões no modelo base (o Illustrated Transformer resume: "Each word is embedded into a vector of size 512").

${fig('lookup')}

Clique nos tokens da figura: cada um acende a sua linha. Não há conta nenhuma aqui, só indexação. O 3Blue1Brown descreve exatamente isso: "It's effectively a lookup table with no input from the surroundings."

> [!conta] o tamanho da tabela no GPT-3
> Com os números do 3Blue1Brown: 50.257 tokens × 12.288 dimensões = 617.558.016 pesos, só nesta primeira etapa. É uma das maiores matrizes do modelo, e ela não "pensa": só guarda um ponto de partida para cada token.

Duas consequências práticas:

1. Os valores da tabela são **aprendidos** no treino, como todos os outros pesos. Começam aleatórios.
2. O vetor de entrada de um token é **sempre o mesmo**, não importa a frase. "banco" de praça e "banco" de dinheiro saem da mesma linha (exemplo nosso). Quem separa os sentidos são as camadas seguintes, como veremos no passo 5.`,
          lab: null,
        },
        {
          title: 'Significado como direção',
          text: `Por que guardar um token como uma lista de números, e não só como um id? Porque números permitem **geometria**. O 3Blue1Brown: durante o treino, o modelo "tends to settle on a set of embeddings where directions in this space have meaning", e "words with similar meanings tend to land on vectors close to each other in that space".

O laboratório ao lado mostra 22 palavras projetadas em 2D. Repare nos grupos: animais perto de animais, realeza perto de realeza.

> [!nota] o que é nosso no laboratório
> Os vetores do laboratório têm só 6 dimensões, **com nome** (realeza, masculino, animal…), e foram desenhados por nós para ficarem legíveis. A projeção em 2D é um PCA de verdade sobre eles.

> [!erro] achar que cada dimensão tem um nome
> Em modelos reais as dimensões são centenas ou milhares e **não têm rótulo**: o significado aparece em direções que misturam muitas coordenadas. O GPT-3 usa 12.288 dimensões, e o 3Blue1Brown observa que "it matters to work in a space with lots of distinct directions".

Por que tantas dimensões? Porque o modelo precisa de espaço para muitas propriedades ao mesmo tempo (gênero, número, tempo verbal, tema, registro…) sem que uma atropele a outra. Em 2D, só cabem duas direções independentes; em 12.288, cabem 12.288, e muitas mais "quase independentes".`,
        },
        {
          title: 'Similaridade de cosseno',
          text: `Para comparar dois vetores usamos o **ângulo** entre eles. A ferramenta é o produto escalar, que o 3Blue1Brown descreve assim: "the dot product is positive when the vectors point in a similar direction, zero if they're perpendicular, and negative when they point in opposite directions."

O produto escalar também cresce com o **tamanho** dos vetores. Para medir só a direção, dividimos pelos tamanhos:

${code('text', 'cos(a, b) = (a · b) / (|a| × |b|)\n\na · b = a1×b1 + a2×b2 + … + an×bn\n|a|   = raiz de (a1² + a2² + … + an²)')}

> [!conta] três pares em 2D (exemplo nosso)
> | a | b | a · b | cosseno | leitura |
> |---|---|---|---|---|
> | (1, 2) | (2, 4) | 10 | 1 | mesma direção (b é o dobro de a) |
> | (1, 2) | (2, −1) | 0 | 0 | perpendiculares, sem relação |
> | (1, 2) | (−1, −2) | −5 | −1 | direções opostas |

Repare na primeira linha: o produto escalar é 10, mas o cosseno é exatamente 1, porque o tamanho não conta. É por isso que buscas semânticas costumam usar cosseno, ou normalizam os vetores antes e usam o produto escalar, que aí dá o mesmo resultado.

Agora no laboratório: clique em duas palavras no gráfico e veja o cosseno.`,
          goal: 'Encontre duas palavras diferentes com similaridade de 0,95 ou mais.',
          check: (s) => s.pair?.[0] !== s.pair?.[1] && s.sim >= 0.95,
          solve: { pair: ['GPU', 'computador'], sim: 0.99 },
        },
        {
          title: 'Aritmética de significado',
          text: `Se direções têm significado, **diferenças** entre vetores também têm. O exemplo clássico, nas palavras do 3Blue1Brown: a diferença entre "mulher" e "homem" é um vetor, e "This difference is quite similar to the difference between king and queen".

Então dá para fazer contas:

${code('text', 'rei − homem + mulher ≈ rainha')}

A leitura geométrica: "rei − homem" tira a direção "masculino" e deixa algo como "realeza"; somar "mulher" acrescenta a direção "feminino". O resultado cai **perto** de rainha, e o vizinho mais próximo desse ponto é a resposta.

> [!erro] esperar que isso funcione sempre
> Em embeddings reais a analogia é aproximada: o 3Blue1Brown diz "quite similar", não "igual". O ponto calculado cai perto da resposta, às vezes com outras palavras no caminho. No nosso laboratório funciona bem porque os eixos foram desenhados para isso.

Altere a fórmula no laboratório e veja os vizinhos do resultado.`,
          goal: 'Monte uma analogia cujo resultado seja "rainha".',
          check: (s) => s.analogy === 'rainha',
          solve: { analogy: 'rainha' },
        },
        {
          title: 'O contexto muda o vetor',
          text: `O embedding de entrada é só o **ponto de partida**. O 3Blue1Brown usa um exemplo em inglês: "the meaning of the word model in the phrase a machine learning model is different from its meaning in the phrase a fashion model". A tabela não sabe disso; quem resolve é a atenção (próximas aulas), que deixa cada vetor puxar informação dos vizinhos.

A imagem que o 3Blue1Brown propõe: o objetivo da rede é permitir que cada vetor "soak up meaning that is more rich and specific than what mere individual words can represent".

| camada | o vetor de "banco" em "sentei no banco da praça" (exemplo nosso) |
|---|---|
| entrada | igual ao de qualquer outro "banco": a linha da tabela |
| depois de algumas camadas | já misturou informação de "sentei" e "praça" |
| última camada | carrega o necessário para prever o próximo token |

O mesmo vale para o fim da sequência: "all the information necessary to predict the next word needs to be encoded into the last vector of the sequence".

+++ E os embeddings que a gente usa em RAG?
Os modelos de embedding usados em busca (módulo de RAG) devolvem **um vetor por texto inteiro**, já com o contexto todo absorvido. São outro modelo, treinado para isso, e não a tabela de entrada de um LLM. A geometria é a mesma (cosseno, vizinhos), por isso tudo o que você viu aqui vale lá.
+++`,
          lab: null,
        },
        {
          title: 'Na saída: de volta ao vocabulário',
          text: `No fim da pilha, o vetor do último token precisa virar uma **probabilidade para cada token do vocabulário**. O 3Blue1Brown descreve dois passos: uma matriz "that maps the very last vector in the context to a list of ~50,000 values, one for each token in the vocabulary", e depois a softmax, que transforma esses valores (os **logits**) numa distribuição.

${fig('unembed')}

Troque o contexto na figura: o vetor final muda, os logits mudam, e a probabilidade se desloca de "azul" para "porta".

Essa matriz de saída tem o formato da tabela de entrada, com linhas e colunas trocadas ("This is often called the unembedding matrix"). O Transformer original reaproveitou a mesma tabela nos dois lugares: "we share the same weight matrix between the two embedding layers and the pre-softmax linear transformation".

> [!conta] por que reaproveitar
> No GPT-3, cada uma dessas matrizes tem cerca de 617 milhões de pesos. Compartilhar a tabela economiza uma delas inteira. Nem todo modelo faz isso; quando não faz, são duas matrizes separadas.

+++ Por que o modelo calcula um vetor final para todos os tokens, se só usa o último?
No treino, cada posição prevê o token seguinte ao mesmo tempo, e todas as previsões entram na perda. Nas palavras do 3Blue1Brown, o treino "turns out to be much more efficient if we use each vector in this final layer to simultaneously make a prediction for what comes immediately after it". Na geração, só a previsão da última posição interessa.
+++

O que acontece depois (temperatura, top-k, top-p) é a aula de amostragem do módulo 1.`,
          lab: null,
        },
      ],
    },
    // ------------------------------------------------------------------ posição
    {
      id: 'posicao',
      title: 'Posição: como o modelo sabe a ordem',
      summary: 'A atenção sozinha não enxerga ordem. Veja a codificação senoidal do paper original, a rotação do RoPE usada nos modelos atuais e por que a máscara causal também carrega posição.',
      lab: { kind: 'position' },
      refs: ['p-attention', 'p-roformer', 'p-nope', 'p-llama'],
      steps: [
        {
          title: 'A atenção não vê ordem',
          text: `A atenção compara cada token com todos os outros e faz uma média ponderada. Nada nessa conta depende de **onde** cada token está: se você embaralhar as palavras, cada uma recebe exatamente a mesma mistura. O paper do NoPE resume: o mecanismo de atenção "is agnostic to the position and order of tokens in the input sequence".

${fig('permute')}

Na figura, "o cão mordeu o homem" e "o homem mordeu o cão" têm as mesmas palavras. Sem posição, a saída de "cão" é **idêntica** nas duas frases, e a camada não tem como saber quem mordeu quem. Marque "somar a codificação de posição" e as saídas se separam.

Por isso o paper original precisou de um remendo: "Since our model contains no recurrence and no convolution, in order for the model to make use of the order of the sequence, we must inject some information about the relative or absolute position of the tokens in the sequence."

| abordagem | onde entra a posição | exemplo |
|---|---|---|
| **absoluta, somada** | um vetor por posição, somado ao embedding na entrada | senoidal (2017), aprendida |
| **relativa, na atenção** | a conta entre query e key passa a depender da distância | RoPE (RoFormer) |

As próximas etapas mostram as duas.`,
          lab: null,
        },
        {
          title: 'Ondas de várias frequências',
          text: `A solução do paper de 2017 é somar ao embedding de cada token um vetor que depende só da posição, calculado com senos e cossenos:

${code('text', 'PE(pos, 2i)   = sin(pos / 10000^(2i/d))\nPE(pos, 2i+1) = cos(pos / 10000^(2i/d))\n\npos = posição do token, i = índice do par de dimensões, d = dimensão do modelo')}

Em palavras: "each dimension of the positional encoding corresponds to a sinusoid". As primeiras dimensões oscilam rápido (mudam a cada token); as últimas oscilam devagar (levam milhares de posições para dar uma volta). "The wavelengths form a geometric progression", de 2π até 10000·2π.

O vetor tem o mesmo tamanho do embedding justamente para poder ser somado: "The positional encodings have the same dimension [...] as the embeddings, so that the two can be summed."

> [!nota] uma analogia (nossa)
> Pense num relógio com muitos ponteiros, cada um girando numa velocidade. A posição de todos os ponteiros juntos identifica um instante sem ambiguidade, e instantes próximos têm ponteiros parecidos.

No laboratório, o mapa de calor mostra o vetor de cada posição (linhas) em todas as 64 dimensões (colunas). Escolha duas posições e veja o produto escalar entre os vetores delas.`,
          lab: { kind: 'position', params: { mode: 'sin' } },
          goal: 'Encontre dois pares de posições diferentes com a mesma distância (por exemplo 10 e 13, depois 40 e 43) e compare o produto escalar.',
          check: (s) => s.mode === 'sin' && s.sinSame,
          solve: { mode: 'sin', sinSame: true },
          hint: 'Mova a posição A e a B pela mesma quantidade.',
        },
        {
          title: 'Por que senos e cossenos',
          text: `O produto escalar que você viu no laboratório não mudou ao deslocar as duas posições juntas: ele depende só da **distância**. Isso não é acaso. Os autores escolheram a função porque "we hypothesized it would allow the model to easily learn to attend by relative positions": para um deslocamento fixo k, o vetor da posição pos + k é uma transformação linear (uma rotação em cada par de dimensões) do vetor da posição pos.

> [!conta] por que só a distância importa
> Em cada par de dimensões, a posição vira o ponto (sin(pos·w), cos(pos·w)) num círculo. O produto escalar de dois pontos no círculo é cos(pos₁·w − pos₂·w): só a diferença das posições aparece. Somando todos os pares, o resultado continua dependendo só de pos₁ − pos₂.

E se o modelo **aprendesse** um vetor por posição, em vez da fórmula? O paper testou: "found that the two versions produced nearly identical results". A escolha pela fórmula foi por outro motivo: "it may allow the model to extrapolate to sequence lengths longer than the ones encountered during training". Uma tabela aprendida não tem linha para a posição 10.001 se o treino parou em 10.000.

> [!erro] confundir "somar" com "concatenar"
> A posição é **somada** ao embedding, coordenada a coordenada, e não grudada no fim do vetor. O modelo aprende a separar as duas informações porque o embedding e a posição ocupam o mesmo espaço de forma diferente.`,
          lab: { kind: 'position', params: { mode: 'sin' } },
        },
        {
          title: 'RoPE: posição como rotação',
          text: `Os modelos atuais quase sempre usam outra ideia, o **RoPE** (Rotary Position Embedding), do paper RoFormer. Em vez de somar um vetor na entrada, ele **gira** as queries e keys dentro de cada camada de atenção, por um ângulo proporcional à posição. Nas palavras dos autores, basta "simply rotate the affine-transformed word embedding vector by amount of angle multiples of its position index".

${code('text', 'para cada par de dimensões i da query na posição m:\n  (x, y) → girado por m·θ_i\n\nθ_i = 10000^(−2i/d)     (as mesmas frequências da senoidal)')}

O ganho aparece no produto escalar da atenção. Se a query está na posição m e a key na posição n, as duas giraram, e o ângulo **entre elas** só depende de m − n. A posição absoluta some da conta e sobra a relativa: o RoPE "naturally incorporates relative position information through rotation matrix product".

| | senoidal (2017) | RoPE |
|---|---|---|
| onde | somada ao embedding, uma vez, na entrada | aplicada em Q e K, em toda camada de atenção |
| operação | soma | rotação ("our approach is multiplicative") |
| o que a atenção vê | posição absoluta misturada ao conteúdo | só a distância entre query e key |

No laboratório, mude para o modo RoPE. A seta verde é um par de dimensões da query, a amarela, da key. Use "mover as duas +10".`,
          lab: { kind: 'position', params: { mode: 'rope' } },
          goal: 'Com o RoPE, observe duas configurações com o mesmo m − n e posições diferentes e compare o produto escalar.',
          check: (s) => s.mode === 'rope' && s.ropeSame,
          solve: { mode: 'rope', ropeSame: true },
          hint: 'O botão "mover as duas +10" mantém m − n.',
        },
        {
          title: 'Longe pesa menos',
          text: `Uma propriedade que o RoFormer prova: com as frequências θ_i do paper de 2017, o produto escalar entre query e key tende a cair quando a distância cresce. "the inner-product will decay when the relative position increase", o que, segundo os autores, "coincides with the intuition that a pair of tokens with a long relative distance should have less connection".

${fig('ropedecay')}

A curva da figura é uma conta nossa da quantidade que o paper limita na seção 3.4.3, com 128 dimensões. Ela cai de forma suave: tokens a 8 posições ainda estão quase "colados"; a milhares de posições, o limite já é bem menor.

> [!erro] ler a curva como regra para todo par
> O paper fala de um **limite superior** que decai, não de cada produto escalar individual. Uma query e uma key distantes ainda podem ter produto alto se o conteúdo delas combinar muito. O decaimento é uma tendência, que o modelo pode vencer quando o conteúdo justifica.

Uma consequência prática: como o RoPE só usa distâncias, ele combina bem com técnicas de cache e com contextos longos, porque a conta entre dois tokens não muda quando a sequência inteira anda para frente.`,
          lab: { kind: 'position', params: { mode: 'rope' } },
        },
        {
          title: 'O que os modelos usam hoje',
          text: `O LLaMA lista o RoPE entre as três mudanças que fez sobre o transformer original: "We remove the absolute positional embeddings, and instead, add rotary positional embeddings (RoPE)", e a rotação entra "at each layer of the network". As outras duas mudanças (pré-normalização com RMSNorm e SwiGLU) são assunto da aula sobre o bloco.

| modelo ou paper | posição |
|---|---|
| Transformer (2017) | senoidal somada na entrada; testou também a aprendida |
| RoFormer (2021) | propõe o RoPE |
| LLaMA (2023) | RoPE em todas as camadas, sem posição absoluta |

+++ E um modelo sem nenhuma codificação de posição?
A figura do passo 1 usou atenção **sem máscara**, como num encoder. Num modelo que gera texto, a máscara causal já quebra a simetria: o token 5 só vê 5 tokens, o token 50 vê 50. O paper do NoPE testou modelos causais sem posição explícita e concluiu que eles "are still competitive with standard models". A hipótese dos autores: "causal attention enables the model to infer the number of predecessors that each token can attend to, thereby approximating its absolute position". Ou seja: "causal LMs might derive positional awareness not only from the explicit positioning mechanism, but also from the effects of the causal mask."
+++

Resumo da aula: a atenção não sabe ordem; a senoidal soma uma "impressão digital" de posição na entrada; o RoPE gira queries e keys para que a atenção enxergue a distância; e a máscara causal, sozinha, já carrega alguma noção de posição.`,
          lab: null,
        },
      ],
    },
    // ------------------------------------------------------------------ atenção
    {
      id: 'atencao',
      title: 'Atenção, passo a passo',
      summary: 'Queries, keys e values, a conta completa feita na mão, por que dividir por √d_k, a máscara causal, várias cabeças, os três usos da atenção e o custo quadrático.',
      lab: { kind: 'attention' },
      refs: ['p-attention', 'illustrated', 'p-bert', 'llm-course', 'p-flash', '3b1b'],
      steps: [
        {
          title: 'Perguntar, comparar, misturar',
          text: `A definição do paper é curta: "An attention function can be described as mapping a query and a set of key-value pairs to an output", e "The output is computed as a weighted sum of the values".

Cada token produz três vetores, multiplicando o seu vetor por três matrizes aprendidas:

| vetor | pergunta que responde (leitura nossa) |
|---|---|
| **query** (Q) | o que este token procura nos outros? |
| **key** (K) | o que este token oferece para quem procura? |
| **value** (V) | o que este token entrega, se for escolhido? |

A query de um token é comparada com a key de cada token (produto escalar); a softmax transforma as comparações em pesos; a saída é a média dos values ponderada por esses pesos.

O exemplo do Illustrated Transformer: em "The animal didn't cross the street because it was too tired", a atenção é o que liga "it" a "animal". No laboratório, "ele" puxa informação de "gato", cinco palavras antes.

> [!nota] uma imagem útil
> Atenção funciona como um dicionário "macio": em vez de achar **uma** chave igual à pergunta e devolver o valor dela, compara a pergunta com **todas** as chaves e devolve uma mistura dos valores, mais peso para as chaves mais parecidas. (Imagem nossa.)`,
          goal: 'Na cabeça de correferência, selecione "ele" e veja para quem ele olha.',
          check: (s) => s.head === 'coref' && s.selectedToken === 'ele' && s.topTarget === 'gato',
          solve: { head: 'coref', selectedToken: 'ele', topTarget: 'gato' },
        },
        {
          title: 'A conta, etapa por etapa',
          text: `A equação (1) do paper, para todas as queries de uma vez:

${code('text', 'Atenção(Q, K, V) = softmax( Q·Kᵀ / √d_k ) · V')}

Parece compacta, mas são seis etapas. Faça cada uma na figura, com três tokens e vetores de 2 dimensões:

${fig('attnmath')}

Pontos para observar:

1. Na etapa **Q·Kᵀ**, a matriz é n × n: uma linha por token que pergunta, uma coluna por token que responde.
2. Na **máscara**, a metade de cima da diagonal vira −∞. Depois da softmax, esses pesos viram **exatamente 0**.
3. Na **softmax**, cada linha soma 1. O primeiro token, com máscara, só pode olhar para si mesmo: peso 1.
4. Na saída, cada linha é uma combinação dos values. Clique numa linha para ver a soma escrita.

> [!erro] achar que a atenção "escolhe" um token
> Os pesos são uma distribuição, não uma escolha. Mesmo quando um peso domina, os outros contribuem um pouco. É uma média ponderada, sempre.`,
          lab: null,
        },
        {
          title: 'Por que dividir por √d_k',
          text: `A divisão por √d_k é o que dá o nome "Scaled Dot-Product Attention". O motivo, nas palavras dos autores: para valores grandes de d_k, "the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients". Uma nota de rodapé explica: se os componentes de q e k forem independentes, com média 0 e variância 1, o produto escalar tem média 0 e variância d_k. O desvio cresce com √d_k. "To counteract this effect, we scale the dot products by" 1/√d_k.

${fig('scale')}

Aumente d_k na figura. Sem a escala, os produtos ficam enormes, e a softmax manda quase 100% do peso para uma única key: a distribuição "satura". Com a escala, os pesos continuam espalhados, como em d_k pequeno.

> [!conta] por que saturar é ruim
> Quando uma probabilidade é quase 1 e as outras quase 0, pequenas mudanças nos pesos da rede quase não mudam a saída da softmax. O gradiente fica perto de zero, e o treino dessas matrizes empaca. Com d_k = 64 (o valor por cabeça no paper), o desvio sem escala seria 8; dividir por √64 = 8 traz de volta para 1.

O paper também compara com a atenção **aditiva**, que usa uma pequena rede em vez do produto escalar: as duas são parecidas em teoria, mas a de produto escalar "is much faster and more space-efficient in practice", porque vira multiplicação de matrizes, a operação mais otimizada que existe em GPU.`,
          lab: null,
        },
        {
          title: 'Máscara causal',
          text: `Um modelo que gera texto não pode olhar o futuro: na hora de prever o token 5, os tokens 6 em diante ainda não existem. O paper diz o motivo: "We need to prevent leftward information flow in the decoder to preserve the auto-regressive property." O Illustrated Transformer descreve como: "by masking future positions" antes da softmax, colocando −∞ nessas células (você viu isso na etapa 4 da figura anterior).

No laboratório, as células vermelhas são as mascaradas. Desligue a máscara: os primeiros tokens passam a enxergar o fim da frase. É o que faz o BERT, que condiciona "on both left and right context in all layers" e é usado em tarefas de entendimento, como classificação.

| | com máscara causal | sem máscara |
|---|---|---|
| quem usa | modelos que geram texto (GPT, Claude, Llama) | encoders, como o BERT |
| cada token vê | ele mesmo e os anteriores | a sequência inteira |
| serve para | prever o próximo token | entender ou classificar um texto pronto |

> [!erro] achar que a máscara esconde parte do prompt
> A máscara só impede que um token veja os que vêm **depois dele**. O último token do prompt vê o prompt inteiro. E cada token novo, quando é gerado, vê tudo o que veio antes, inclusive o que o próprio modelo já escreveu.

A máscara também tem um efeito colateral útil na inferência: como o passado não depende do futuro, os cálculos dos tokens antigos nunca mudam. É isso que torna possível o cache KV da última aula.`,
        },
        {
          title: 'Várias cabeças',
          text: `Uma única atenção faz **uma** média por token. O paper argumenta que isso é pouco: "With a single attention head, averaging inhibits this", e propõe várias atenções em paralelo, cada uma com suas próprias matrizes Q, K e V. "Multi-head attention allows the model to jointly attend to information from different representation subspaces at different positions."

No modelo base são **8 cabeças**, cada uma trabalhando em 64 dimensões (512 / 8). As saídas são concatenadas e passam por mais uma matriz. O custo não explode: "Due to the reduced dimension of each head, the total computational cost is similar to that of single-head attention with full dimensionality."

> [!conta] as formas numa camada do modelo base
> | tensor | forma |
> |---|---|
> | entrada (n tokens) | n × 512 |
> | Q, K, V de uma cabeça | n × 64 cada |
> | pesos de atenção de uma cabeça | n × n |
> | saída de uma cabeça | n × 64 |
> | 8 cabeças concatenadas | n × 512 |
> | depois da matriz de saída | n × 512 |

Os autores observaram que "Not only do individual attention heads clearly learn to perform different tasks, many appear to exhibit behavior related to the syntactic and semantic structure of the sentences."

> [!nota] o que é nosso no laboratório
> As nossas três cabeças foram escritas à mão para ficarem legíveis. Em modelos treinados os papéis emergem do treino e quase nunca são tão limpos.`,
          goal: 'Olhe as três cabeças: selecione a de "verbo → sujeito/lugar".',
          check: (s) => s.head === 'syntax',
          solve: { head: 'syntax' },
        },
        {
          title: 'Os três usos da atenção',
          text: `O Transformer de 2017 era um tradutor, com um **encoder** (lê a frase de origem) e um **decoder** (escreve a tradução). Ele usa atenção de três formas:

| onde | de onde vêm Q, K e V | máscara |
|---|---|---|
| auto-atenção do encoder | Q, K e V da mesma sequência | não |
| auto-atenção do decoder | Q, K e V da sequência gerada até agora | causal |
| atenção encoder-decoder (cruzada) | Q do decoder; K e V da saída do encoder | não |

Na atenção cruzada, "the queries come from the previous decoder layer, and the memory keys and values come from the output of the encoder". É assim que cada palavra da tradução consulta a frase original.

Os LLMs que você usa ficaram só com a segunda linha. O LLM Course descreve a evolução "from encoder-decoder Transformers to decoder-only architectures like GPT, which form the basis of modern LLMs". Num modelo **só-decoder**, o prompt e a resposta são uma sequência só, e a auto-atenção causal faz o papel das três.

> [!nota] onde a atenção cruzada continua viva
> Arquiteturas que juntam duas sequências diferentes (por exemplo, texto e áudio, ou modelos encoder-decoder de tradução) ainda usam a terceira linha. Em LLMs só-decoder, imagens e documentos entram como tokens na mesma sequência.`,
          lab: null,
        },
        {
          title: 'O custo quadrático',
          text: `Cada token compara a sua query com a key de todos os anteriores. Com n tokens, são da ordem de n² comparações, por cabeça e por camada. O paper do FlashAttention resume: "the time and memory complexity of self-attention are quadratic in sequence length".

${fig('quadratic')}

> [!conta] de 8 mil para 1 milhão de tokens
> Multiplicar o contexto por 128 (de 8.192 para 1.048.576 tokens) multiplica as comparações por cerca de 16.000 (128²). A tabela da figura mostra a mesma explosão com 1 milhão.

Em 2017, isso era uma vantagem: a Tabela 1 do paper mostra que, contra redes recorrentes, "self-attention layers are faster than recurrent layers when the sequence length [...] is smaller than the representation dimensionality", e que "a self-attention layer connects all positions with a constant number of sequentially executed operations": tudo em paralelo, sem esperar o token anterior. Com contextos de centenas de milhares de tokens, o n² virou o gargalo.

O FlashAttention ataca o problema sem aproximar nada: é "an IO-aware exact attention algorithm that uses tiling to reduce the number of memory reads/writes between GPU high bandwidth memory (HBM) and GPU on-chip SRAM". As contas são as mesmas; o ganho vem de mover menos dados entre a memória lenta e a rápida da GPU.

+++ Exato contra aproximado
Há duas famílias de soluções para o custo da atenção. As **aproximadas** (atenção esparsa, de baixo posto) calculam menos pares e aceitam um resultado diferente. As **exatas**, como o FlashAttention, calculam todos os pares, mas organizam a computação para gastar menos memória e menos idas à memória. O paper do FlashAttention observa que métodos aproximados "often do not achieve wall-clock speedup", o que motivou a abordagem exata.
+++`,
          lab: null,
        },
      ],
    },
    // ------------------------------------------------------------------ bloco
    {
      id: 'arquitetura',
      title: 'O bloco do transformer, peça por peça',
      summary: 'O fluxo residual, onde fica a normalização (Post-LN e Pre-LN), RMSNorm, a rede feed-forward de ReLU a SwiGLU e a conta dos parâmetros de um modelo de 7B.',
      lab: { kind: 'transformer' },
      refs: ['p-attention', 'illustrated', 'llm-course', '3b1b-gpt', 'p-preln', 'p-rmsnorm', 'p-gelu', 'p-glu', 'p-llama', 'p-mistral', 'karpathy-gpt'],
      steps: [
        {
          title: 'O caminho de um token',
          text: `Um LLM moderno é um transformer **só-decoder**: o LLM Course fala da evolução "from encoder-decoder Transformers to decoder-only architectures like GPT, which form the basis of modern LLMs". É uma pilha de blocos iguais, e cada bloco tem duas subcamadas: atenção e uma rede feed-forward (FFN).

| etapa | o que faz | forma do tensor (n tokens, dimensão d) |
|---|---|---|
| embedding (+ posição) | busca o vetor de cada token | n × d |
| N blocos: atenção | mistura informação **entre** tokens | n × d |
| N blocos: FFN | processa cada token **sozinho** | n × d |
| normalização final | estabiliza a escala | n × d |
| matriz de saída | um logit por token do vocabulário | n × vocabulário |
| softmax e amostragem | escolhe o próximo token | 1 token |

Repare que a forma n × d se mantém de ponta a ponta da pilha. No paper: "all sub-layers in the model, as well as the embedding layers, produce outputs of dimension" d_model = 512. É isso que permite empilhar quantos blocos quisermos.

E no fim, como vimos na aula de embeddings, "all the information necessary to predict the next word needs to be encoded into the last vector of the sequence".

Clique em cada bloco do laboratório para ver o que faz e a forma do tensor que passa por ele.`,
          goal: 'Percorra todos os blocos, do token à amostragem.',
          check: (s) => s.maxStep >= s.last,
          solve: { maxStep: 9, last: 9 },
        },
        {
          title: 'O fluxo residual',
          text: `Cada subcamada calcula algo e **soma** ao vetor que recebeu, em vez de substituí-lo. No paper: "We employ a residual connection [11] around each of the two sub-layers, followed by layer normalization".

${code('text', 'x = x + Atenção(x)\nx = x + FFN(x)')}

Uma imagem que ajuda (nossa, não do paper): existe um **fluxo** de vetores que atravessa a pilha de baixo para cima, e cada subcamada lê desse fluxo e escreve uma correção nele. A atenção escreve o que aprendeu dos vizinhos; a FFN escreve o que processou do próprio token.

Por que somar, e não substituir?

1. **O sinal não se perde.** Mesmo com dezenas de camadas, a informação do embedding original continua disponível lá em cima, porque ninguém apaga o fluxo.
2. **O gradiente tem atalho.** No treino, o gradiente volta pela soma direto para as camadas de baixo, sem passar por todas as transformações no caminho.
3. **Uma camada pode "não fazer nada".** Se a correção for zero, a camada vira identidade. Começar perto disso facilita o treino de redes profundas.

> [!erro] achar que cada camada "reescreve" o vetor
> Por causa do resíduo, cada camada só **acrescenta**. O vetor final é a soma do embedding com todas as contribuições de todas as subcamadas.

A FFN, por sua vez, "is applied to each position separately and identically": a mesma rede, token por token. Toda troca de informação entre tokens acontece na atenção.`,
          lab: null,
        },
        {
          title: 'Normalizar antes ou depois',
          text: `O paper de 2017 normaliza **depois** da soma: saída = LayerNorm(x + Subcamada(x)). Esse arranjo ficou conhecido como **Post-LN**. Um estudo de 2020 mostrou que "the location of layer normalization matters": no Post-LN, os gradientes perto da saída começam grandes, e o treino precisa de um aquecimento cuidadoso da taxa de aprendizado.

A alternativa, **Pre-LN**, normaliza a entrada de cada subcamada e deixa o resíduo limpo: saída = x + Subcamada(Norm(x)). Os autores mostram que, nesse caso, "the gradients are well-behaved at initialization", e que "Pre-LN Transformers without the warm-up stage can reach comparable results with baselines while requiring significantly less training time and hyper-parameter tuning".

${fig('prepost')}

Alterne as duas variantes na figura e siga o ponto verde (o resíduo): no Pre-LN ele vai da entrada à saída sem passar por nenhuma normalização.

O LLaMA adota o Pre-LN e explica o motivo: "To improve the training stability, we normalize the input of each transformer sub-layer, instead of normalizing the output."

| | Post-LN (2017) | Pre-LN (LLaMA e outros) |
|---|---|---|
| onde fica a norma | no caminho principal, depois da soma | no ramo, antes da subcamada |
| resíduo | passa por uma norma a cada subcamada | atravessa a pilha intacto |
| treino | precisa de aquecimento da taxa de aprendizado | estável desde o início, segundo o estudo |
| detalhe | | precisa de uma normalização final antes da saída |`,
          lab: null,
        },
        {
          title: 'LayerNorm e RMSNorm',
          text: `A **LayerNorm** pega o vetor de um token, subtrai a média das coordenadas e divide pelo desvio padrão; depois multiplica por um ganho aprendido. O paper do RMSNorm propõe simplificar: a hipótese é que "re-centering invariance in LayerNorm is dispensable", ou seja, não precisa subtrair a média.

${code('text', 'LayerNorm(x) = (x − média(x)) / desvio(x) × γ + β\nRMSNorm(x)   =  x / RMS(x) × γ\n\nRMS(x) = raiz da média dos quadrados = raiz de ((x1² + … + xd²) / d)')}

${fig('norm')}

Faça o teste na figura:

1. **Some 3 a tudo.** A LayerNorm não muda (ela tira a média); a RMSNorm muda, porque não recentra.
2. **Multiplique por 4.** Nenhuma das duas muda: as duas dividem pela escala. É a propriedade que o paper chama de "re-scaling invariance property".

Por que trocar? Menos conta: "RMSNorm is computationally simpler and thus more efficient than LayerNorm", e o paper relata desempenho comparável. O LLaMA usa exatamente essa combinação: pré-normalização com RMSNorm.

> [!nota] por que normalizar, afinal
> Sem normalização, a escala dos vetores pode crescer ou encolher camada após camada, e as subcamadas recebem entradas de tamanhos muito diferentes ao longo do treino. A normalização entrega a cada subcamada um vetor de escala previsível. (Resumo nosso; o paper do RMSNorm fala em estabilizar o treino e acelerar a convergência.)`,
          lab: null,
        },
        {
          title: 'A rede feed-forward',
          text: `A segunda subcamada do bloco é a FFN. No paper de 2017: "This consists of two linear transformations with a ReLU activation in between", com a camada interna 4 vezes mais larga que o modelo (2048 contra 512).

${code('text', 'FFN(x) = W2 · ReLU(W1 · x)        W1: 512 → 2048, W2: 2048 → 512')}

Essa ativação no meio é a única parte **não linear** do bloco além da softmax. Duas evoluções importantes:

- **GELU**: em vez de cortar tudo o que é negativo, a GELU "weights inputs by their value, rather than gates inputs by their sign as in ReLUs". A curva é suave perto de zero.
- **SwiGLU**: uma família de FFNs "com portão", do paper GLU Variants. Uma projeção passa pela ativação Swish e multiplica, coordenada a coordenada, uma segunda projeção. "All of these layers have three weight matrices, as opposed to two for the original FFN."

${fig('activations')}

O LLaMA usa a segunda: "We replace the ReLU non-linearity by the SwiGLU activation function".

> [!conta] três matrizes sem aumentar o modelo
> FFN original: 2 matrizes de d × 4d = **8d²** parâmetros.
> SwiGLU com a camada interna reduzida para (2/3)·4d: 3 matrizes de d × (8/3)d = **8d²**.
> É o mesmo total. O paper do GLU reduz a camada interna exatamente para manter parâmetros e computação constantes, e o LLaMA usa a mesma proporção de 2/3·4d.

+++ Para que serve a FFN, se a atenção já mistura tudo?
A atenção decide **de onde** puxar informação; a FFN decide **o que fazer** com ela, token por token. Como a camada interna é larga, a FFN guarda a maior parte dos parâmetros do bloco (próximo passo), e muito do que o modelo "sabe" fica nesses pesos. Quando um modelo usa mistura de especialistas (próxima aula), é a FFN que vira vários especialistas.
+++`,
          lab: null,
        },
        {
          title: 'Onde moram os parâmetros',
          text: `Quase todos os parâmetros estão nas matrizes da atenção e da FFN de cada camada. Escolha o Mistral 7B na figura: os números vêm da Tabela 1 do paper (dimensão 4096, 32 camadas, 32 cabeças de query, 8 de K/V, 128 por cabeça, FFN interna de 14.336, vocabulário de 32.000).

${fig('params')}

> [!conta] o Mistral 7B, camada por camada
> | peça | conta | parâmetros |
> |---|---|---|
> | Wq e Wo | 2 × 4096 × (32 × 128) | 33,6 M |
> | Wk e Wv (GQA) | 2 × 4096 × (8 × 128) | 8,4 M |
> | FFN SwiGLU | 3 × 4096 × 14.336 | 176,2 M |
> | **uma camada** | | **218,1 M** |
> | 32 camadas | | 6,98 B |
> | embeddings e saída | 2 × 32.000 × 4096 | 0,26 B |
> | **total** | | **≈ 7,24 B** |
>
> A FFN fica com cerca de 80% de cada camada. Conta nossa, sem vieses e sem os pesos das normalizações; é por isso que o modelo se chama "7B".

No Transformer de 2017 a proporção era parecida: com d = 512 e FFN de 2048, a FFN tem 8d² parâmetros por camada e a atenção 4d², ou seja, dois terços na FFN.

"70B" quer dizer 70 bilhões desses números. Em 16 bits (2 bytes cada), são 140 GB só para guardar os pesos, antes de qualquer cache. No laboratório, troque o tamanho do modelo e veja as formas mudarem.`,
          goal: 'Veja a configuração do modelo de 70B.',
          check: (s) => s.size === '70B',
          solve: { size: '70B' },
        },
      ],
    },
    // ------------------------------------------------------------------ MoE
    {
      id: 'moe',
      title: 'Mistura de especialistas (MoE)',
      summary: 'Trocar a FFN por vários especialistas e um roteador: muitos parâmetros no total, poucos ativos por token. Capacidade, tokens descartados e o que os especialistas realmente aprendem.',
      lab: { kind: 'moe' },
      refs: ['p-moe', 'p-switch', 'p-mixtral'],
      steps: [
        {
          title: 'Mais parâmetros sem mais conta',
          text: `Na aula anterior, a FFN ficou com 80% dos parâmetros de cada camada. A ideia da **mistura de especialistas** é ter **várias** FFNs por camada e usar só algumas por token.

O paper de 2017 que trouxe a ideia para redes grandes descreve "a Sparsely-Gated Mixture-of-Experts layer (MoE), consisting of up to thousands of feed-forward sub-networks", em que "A trainable gating network determines a sparse combination of these experts to use for each example". O objetivo era crescer a capacidade do modelo sem crescer a conta: os autores relatam "greater than 1000x improvements in model capacity with only minor losses in computational efficiency".

No Mixtral, cada especialista é simplesmente uma FFN comum: "an expert is a standard feedforward block as in a vanilla transformer architecture". O resto do bloco (atenção, normalização, resíduo) não muda.

| | bloco denso | bloco MoE |
|---|---|---|
| atenção | 1 | 1 (igual) |
| FFN | 1 | N especialistas + 1 roteador |
| FFNs usadas por token | 1 | k (por exemplo, 2 de 8) |
| parâmetros que o token usa | todos | uma fração |

O laboratório ao lado já mostra uma camada do Mixtral: 16 tokens de exemplo, 8 especialistas, 2 por token.`,
        },
        {
          title: 'O roteador',
          text: `Em cada camada MoE, um **roteador** decide para quais especialistas cada token vai. No Mixtral: "Each input vector is assigned to 2 of the 8 experts by a router", e "The layer’s output is the weighted sum of the outputs of the two selected experts."

O roteador é só uma camada linear com uma softmax, aplicada a poucas opções. O paper do Mixtral descreve a implementação: "a simple and performant one is implemented by taking the softmax over the Top-K logits of a linear layer".

${code('text', 'logits = W_roteador · x            (um número por especialista)\nescolhidos = os k maiores logits\npesos = softmax(logits dos escolhidos)\nsaída = Σ pesos_i × Especialista_i(x)')}

Na tabela do laboratório, cada linha é um token e cada coluna um especialista; o número na célula é o peso (%) que o especialista recebe na soma.

> [!erro] achar que o roteador escolhe uma vez por frase
> A escolha é **por token e por camada**. "Even though each token only sees two experts, the selected experts can be different at each timestep." Numa resposta de 500 tokens num modelo de 32 camadas, são 16.000 decisões de roteamento.

O valor de k controla a conta: "The value of K – the number of experts used per token – is a hyper-parameter that modulates the amount of compute used to process each token."`,
          lab: { kind: 'moe', params: { experts: '4', k: 1 } },
          goal: 'Reproduza a configuração do Mixtral: 8 especialistas, 2 por token. Veja os parâmetros totais e ativos.',
          check: (s) => s.experts === 8 && s.k === 2,
          solve: { experts: 8, k: 2 },
        },
        {
          title: 'Total contra ativo',
          text: `Com MoE, um modelo tem dois tamanhos. O paper do Mixtral distingue "the model’s total parameter count (commonly referenced as the sparse parameter count)" do "active parameter count", os parâmetros usados para processar um token.

Os números do Mixtral: "each token has access to 47B parameters, but only uses 13B active parameters during inference".

> [!conta] de onde vêm 47B e 13B
> Com a Tabela 1 do Mixtral (as mesmas dimensões do Mistral 7B, mas 8 especialistas):
>
> | peça | por camada |
> |---|---|
> | atenção | 41,9 M |
> | 8 especialistas SwiGLU | 8 × 176,2 M = 1.409 M |
> | 2 especialistas ativos | 352,3 M |
>
> Total: 32 × 1.451 M + 0,26 B de embeddings ≈ **46,7 B**. Ativos: 32 × 394 M + 0,26 B ≈ **12,9 B**. Bate com os "47B" e "13B" do paper. Conta nossa, sem vieses e normalizações.

Aumentar o número de especialistas mantendo k cresce só o total: "one can increase the model’s parameter count while keeping its computational cost effectively constant". Teste no laboratório com 16 especialistas.

> [!erro] achar que MoE economiza memória
> A conta por token cai, mas **todos** os especialistas precisam estar na memória, porque o próximo token pode escolher qualquer um. O próprio paper avisa que a análise de parâmetros ativos "does not consider the memory costs", e que "The memory costs for serving Mixtral are proportional to its sparse parameter count, 47B".`,
          goal: 'Dobre os especialistas para 16, mantendo 2 por token: compare total e ativos com a configuração anterior.',
          check: (s) => s.experts === 16 && s.k === 2,
          solve: { experts: 16, k: 2 },
        },
        {
          title: 'Balancear a carga',
          text: `Na prática, os especialistas rodam em paralelo, muitas vezes em GPUs diferentes, e cada um processa um lote de tamanho fixo. O Switch Transformer define essa **capacidade**: cada especialista aceita (tokens / especialistas) × fator de capacidade. O Switch também simplifica o roteamento ao extremo: "we instead use a simplified strategy where we route to only a single expert".

O problema aparece quando o roteador manda tokens demais para o mesmo especialista: "If too many tokens are routed to an expert (referred to later as dropped tokens), computation is skipped and the token representation is passed directly to the next layer through the residual connection."

| fator de capacidade | efeito |
|---|---|
| baixo | lotes pequenos e baratos, mais tokens descartados |
| alto | menos descarte, mais conta e mais memória ("increases computation and communication costs") |

O paper resume a troca: "A larger capacity factor alleviates this overflow issue, but also increases computation and communication costs".

A outra ferramenta é ensinar o roteador a espalhar a carga. "To encourage a balanced load across experts we add an auxiliary loss": um termo extra na perda que penaliza especialistas sobrecarregados.

No laboratório, coloque k = 1 (como no Switch) e procure o menor fator de capacidade sem nenhum token descartado. As linhas vermelhas são tokens que pularam a camada pelo resíduo.`,
          goal: 'Com k = 1, ajuste o fator de capacidade para o menor valor sem nenhum token descartado.',
          check: (s) => s.k === 1 && s.dropped === 0 && s.cf === s.minCf,
          solve: { k: 1, dropped: 0, cf: 1.5, minCf: 1.5 },
          hint: 'O cartão "menor fator sem descarte" mostra o valor.',
        },
        {
          title: 'O que os especialistas aprendem',
          text: `O nome "especialista" sugere um especialista em biologia, outro em matemática. A análise de roteamento do Mixtral testou exatamente isso, medindo a escolha de especialistas em textos de domínios diferentes (ArXiv, GitHub, Wikipedia, matemática…), e concluiu o contrário: "The selection of experts appears to be more aligned with the syntax rather than the domain, especially at the initial and final layers."

Alguns exemplos do paper: "words such as 'self' in Python and 'Question' in English often get routed through the same expert even though they involve multiple tokens", e "in code, the indentation tokens are always assigned to the same experts".

Os autores também observaram que tokens vizinhos tendem a ir para os mesmos especialistas: "consecutive tokens are often assigned the same experts".

> [!erro] "o modelo manda perguntas de química para o especialista de química"
> Não há especialista por assunto, e o roteamento não é por pergunta: é token a token, camada a camada, e segue mais a forma do texto (sintaxe, indentação, palavras recorrentes) do que o tema.

| ponto | resumo |
|---|---|
| ganho | mais parâmetros (mais capacidade) com a mesma conta por token |
| custo | memória para todos os especialistas, roteamento, balanceamento |
| especialização | mais sintática que temática, segundo o Mixtral |`,
        },
      ],
    },
    // ------------------------------------------------------------------ inferência
    {
      id: 'inferencia',
      title: 'Inferência: prefill, decode e cache KV',
      summary: 'Por que o primeiro token demora, quanto pesa o cache KV, como GQA e janela deslizante o encolhem, e como servidores gerenciam essa memória.',
      lab: { kind: 'inference' },
      refs: ['ms-fund', 'p-paged', 'p-gqa', 'p-mqa', 'p-mistral', 'claude-pricing'],
      steps: [
        {
          title: 'Duas fases',
          text: `A Microsoft descreve as duas fases assim: o prefill "processes all input tokens"; o decode "processes one token at a time using the cache".

1. **Prefill**: o prompt inteiro passa pela rede de uma vez, todos os tokens em paralelo. Define o *tempo até o primeiro token* (TTFT).
2. **Decode**: um token por passo, cada passo dependendo do anterior: "Each token requires a full forward pass through the model." Define os *tokens por segundo*.

| | prefill | decode |
|---|---|---|
| tokens por passo | todos os do prompt | 1 |
| paralelismo | alto: uma grande multiplicação de matrizes | baixo: um vetor por vez |
| gargalo típico | computação | ler pesos e cache da memória |
| métrica | tempo até o primeiro token | tokens por segundo |

> [!nota] por que o decode é limitado pela memória
> Para gerar **um** token, a GPU precisa ler **todos** os pesos do modelo e o cache. O paper do MQA descreve o decode como "often slow, due to the memory-bandwidth cost of repeatedly loading the large" tensores de keys e values. Por isso tantas otimizações de inferência miram a memória, e não as contas.

No laboratório, aumente o prompt e veja o TTFT subir; aumente a saída e veja o tempo total crescer.`,
        },
        {
          title: 'O cache KV',
          text: `Por causa da máscara causal, as keys e values de um token nunca mudam depois de calculadas: tokens novos não alteram o passado. Então guardamos esses vetores (**cache KV**) e, a cada passo do decode, calculamos Q, K e V **só do token novo**; as keys e values antigas vêm do cache.

${code('text', 'passo t do decode:\n  q, k, v = projeções do token t\n  cache_K.append(k); cache_V.append(v)\n  saída = softmax(q · cache_Kᵀ / √d_k) · cache_V')}

Sem cache, cada token novo recalcula K e V de todo o contexto, de novo, em todas as camadas. O preço do cache é **memória**; o paper do vLLM diz que ela "is huge and grows and shrinks dynamically".

Por que não guardar também as queries? Porque a query de um token antigo não é mais usada: só a query do token **atual** procura no passado. (Conclusão direta da conta acima.)

No laboratório, ligue e desligue o cache e compare.`,
          goal: 'Compare: veja os números com o cache ligado e desligado.',
          check: (s) => s.seenOn && s.seenOff,
          solve: { seenOn: true, seenOff: true },
        },
        {
          title: 'Quanto ocupa o cache',
          text: `O tamanho do cache por token é uma conta simples: para cada camada, uma key e um value com a largura das cabeças de K/V.

${code('text', 'bytes por token = 2 (K e V) × camadas × cabeças de K/V × dimensão por cabeça × bytes por número')}

O paper do vLLM faz a conta para o OPT-13B: "the KV cache of a single token demands 800 KB of space" (2 × 5120 × 40 camadas × 2 bytes). Com sequências de até 2048 tokens, "the memory required to store the KV cache of one request can be as much as 1.6 GB".

${fig('kvcalc')}

Brinque com a figura: o cache cresce **linearmente** com o tamanho do contexto e com o número de pedidos simultâneos. Com contextos longos, ele passa fácil do tamanho dos pesos.

> [!conta] Mistral 7B contra OPT-13B
> O Mistral 7B usa 8 cabeças de K/V de 128 dimensões em 32 camadas: 2 × 32 × 8 × 128 × 2 bytes = **128 KB por token**, mais de 6 vezes menos que os ~800 KB do OPT-13B. A diferença vem quase toda das cabeças de K/V compartilhadas (próximo passo). Sem esse compartilhamento, seriam 512 KB.

Na GPU de 40 GB que o paper do vLLM analisa, "Approximately 65% of the memory is allocated for the model weights", e quase 30% fica para os estados dos pedidos, principalmente o cache KV. É esse pedaço que limita quantos usuários um servidor atende ao mesmo tempo.`,
          lab: null,
        },
        {
          title: 'MQA e GQA: dividir keys e values',
          text: `Se o cache é grande porque cada cabeça tem as suas keys e values, uma saída é **dividir**. O MQA (multi-query attention, 2019) é a versão extrema: todas as cabeças de query usam um único par de K e V, "greatly reducing the size of these tensors and hence the memory bandwidth requirements of incremental decoding". O preço é alguma perda de qualidade.

O **GQA** (grouped-query attention) fica no meio: usa "an intermediate (more than one, less than number of query heads) number of key-value heads". Grupos de queries dividem um par de K/V.

${fig('gqa')}

| variante | cabeças de K/V | cache | qualidade |
|---|---|---|---|
| MHA (original) | uma por query | 100% | referência |
| GQA | uma por grupo | 1/(tamanho do grupo) | perto do MHA |
| MQA | uma só | 1/(cabeças) | alguma perda |

O paper do GQA relata que "uptrained GQA achieves quality close to multi-head attention with comparable speed to MQA", e mostra que dá para converter um modelo MHA já treinado com 5% da computação do pré-treino.

O Mistral 7B usa GQA (32 de query, 8 de K/V, grupos de 4): "Our model leverages grouped-query attention (GQA) for faster inference". Veja na figura com 8 queries e 2 pares de K/V.`,
          lab: null,
        },
        {
          title: 'Janela deslizante',
          text: `Outra forma de limitar o cache: não deixar a atenção olhar para trás indefinidamente. No Mistral 7B, cada token olha só as últimas W posições (W = 4096) da camada anterior. Mesmo assim, a informação de longe chega: "SWA exploits the stacked layers of a transformer to attend information beyond the window size". Depois de k camadas, um token pode ter recebido informação de até k × W posições atrás.

${fig('window')}

Na figura, aumente as camadas e veja o alcance crescer de W em W.

Com uma janela fixa, o cache também fica fixo: "A fixed attention span means that we can limit our cache size using a rolling buffer cache." O cache tem W posições, e a posição i é gravada no lugar i mod W, sobrescrevendo a mais antiga. O efeito relatado: "On a sequence length of 32k tokens, this reduces the cache memory usage by 8x, without impacting the model quality."

> [!erro] achar que a janela é o tamanho do contexto
> A janela limita o que **cada camada** vê diretamente. O contexto que o modelo aceita pode ser maior (8192 no Mistral 7B), e a informação de fora da janela ainda chega, indiretamente, pelas camadas.`,
          lab: null,
        },
        {
          title: 'Gerenciar a memória do cache',
          text: `Mesmo com o cache do tamanho certo, servidores desperdiçavam memória. O problema é que ninguém sabe de antemão quantos tokens uma resposta terá, então os sistemas reservavam o máximo para cada pedido. O paper do vLLM mediu: "only 20.4% - 38.2% of the KV cache memory is used to store the actual token states in the existing systems".

A solução, o **PagedAttention**, vem dos sistemas operacionais: é "an attention algorithm inspired by the classical virtual memory and paging techniques in operating systems". O cache de cada pedido é guardado em blocos pequenos, alocados conforme a resposta cresce, e esses blocos não precisam ficar contíguos na memória.

| problema | sem paginação | com PagedAttention |
|---|---|---|
| reserva | o máximo possível, por pedido | bloco a bloco, conforme cresce |
| fragmentação | sobras entre pedidos | quase nenhuma ("near-zero waste in KV cache memory") |
| compartilhamento | cada pedido com o seu cache | prefixos comuns podem dividir blocos |

O resultado relatado: o vLLM "improves the throughput of popular LLMs by 2-4" vezes com a mesma latência.

> [!nota] onde você encontra isso
> Você não implementa PagedAttention; ele está dentro do servidor de inferência (o vLLM é o projeto do paper). Mas entender o cache explica por que provedores cobram menos por tokens **em cache** e por que contextos longos custam mais: a conta é memória.`,
          lab: null,
        },
        {
          title: 'O que isso muda no seu produto',
          text: `1. Prompts longos atrasam o **primeiro token**; respostas longas atrasam o **fim**: "longer responses take proportionally longer to generate". Faça streaming para o usuário ver progresso.
2. O **cache de prompt** das APIs reaproveita o processamento de um prefixo repetido (system prompt, documentos); no Claude, a leitura do cache custa "0.1x" do preço de entrada. Coloque o que é fixo no começo do prompt e o que muda no fim.
3. Peça respostas curtas quando puder: tokens de saída custam tempo e dinheiro, e cada um é um passo de decode.
4. Ao hospedar um modelo aberto, some **pesos + cache**: o cache cresce com contexto × usuários simultâneos (a figura do cache KV deste módulo faz a conta). Modelos com GQA e janela deslizante cabem em menos memória com o mesmo contexto.
5. Um modelo MoE com poucos parâmetros ativos é rápido por token, mas precisa de memória para **todos** os especialistas.`,
        },
        {
          title: 'Verificação do módulo',
          text: 'Seis perguntas sobre o módulo inteiro. Errou? A explicação aparece logo abaixo da resposta.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Por dentro do Transformer',
              questions: [
                { q: 'Na entrada do modelo, os vetores de "banco" em "banco da praça" e "banco de dados" são:', options: ['diferentes, porque o embedding já considera o contexto', 'iguais: os dois saem da mesma linha da tabela', 'iguais só se a temperatura for 0'], answer: 1, why: 'O embedding de entrada é uma consulta na tabela, sem contexto. Quem diferencia os sentidos são as camadas de atenção.' },
                { q: 'Sem nenhuma informação de posição e sem máscara, uma camada de atenção trata "o cão mordeu o homem" e "o homem mordeu o cão":', options: ['como frases diferentes', 'igual: cada palavra recebe a mesma saída nas duas', 'como erro de gramática'], answer: 1, why: 'A atenção é uma média ponderada que não depende da ordem; por isso o paper de 2017 soma uma codificação de posição.' },
                { q: 'Por que a atenção divide Q·Kᵀ por √d_k?', options: ['para economizar memória', 'para os produtos não crescerem com a dimensão e saturarem a softmax', 'para aplicar a máscara causal'], answer: 1, why: 'Com componentes de variância 1, o produto escalar tem variância d_k. Dividir por √d_k evita a softmax saturada, de gradientes minúsculos.' },
                { q: 'No Mistral 7B, a maior parte dos parâmetros de cada camada está:', options: ['na atenção', 'na rede feed-forward (FFN)', 'na normalização'], answer: 1, why: 'A FFN SwiGLU tem 176 M de parâmetros por camada contra 42 M da atenção: cerca de 80%.' },
                { q: 'O Mixtral tem 47B parâmetros e usa 13B por token. Para servir o modelo, a memória precisa comportar:', options: ['13B, só os ativos', '47B: qualquer especialista pode ser escolhido no próximo token', '8 × 13B'], answer: 1, why: 'O paper diz que o custo de memória é proporcional aos 47B, embora a conta por token use 13B.' },
                { q: 'Qual mudança reduz o cache KV sem reduzir o contexto?', options: ['aumentar o número de cabeças de query', 'GQA: grupos de queries dividindo as mesmas keys e values', 'trocar LayerNorm por RMSNorm'], answer: 1, why: 'O cache guarda K e V por cabeça de K/V; com GQA há menos cabeças de K/V. No Mistral 7B, 8 em vez de 32.' },
              ],
            },
          },
          goal: 'Acerte as 6 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 6, total: 6 },
        },
      ],
    },
  ],
};
