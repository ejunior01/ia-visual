import type { Lesson, Module, Step } from './types';

/**
 * Conteúdo vindo do roadmap AI Engineer do roadmap.sh (PDF e textos de cada tópico no repositório
 * kamranahmedse/developer-roadmap) e das fontes primárias que ele aponta, lidas em dezembro de 2026.
 * Citações literais ficam entre aspas, em inglês.
 */

// ---------------------------------------------------------------- M1: o papel

export const L_ENGENHEIRO: Lesson = {
  id: 'engenheiro-de-ia',
  title: 'O que faz um engenheiro de IA',
  summary: 'Construir produtos sobre modelos pré-treinados, e como este curso cobre o roadmap AI Engineer.',
  refs: ['roadmap', 'latent-ai-eng'],
  steps: [
    {
      title: 'Engenheiro de IA, engenheiro de ML',
      text: `O roadmap **AI Engineer** do roadmap.sh traça a diferença assim:

> "An AI Engineer uses pre-trained models and existing AI tools to improve user experiences. They focus on applying AI in practical ways, without building models from scratch."

Pesquisadores e engenheiros de ML, por outro lado, focam em criar modelos novos ou em teoria.

O artigo *The Rise of the AI Engineer*, do Latent Space (junho de 2023), descreve o papel. O argumento: modelos de base acessíveis por API causaram uma mudança "shift right" na IA aplicada, e "when it comes to shipping AI products, you want engineers, not researchers". A fronteira, a "API line", é permeável: engenheiros de IA também podem ir para a esquerda, ajustar e hospedar modelos, e é por isso que este curso também cobre treino, fine-tuning e quantização.`,
      lab: null,
    },
    {
      title: 'IA e AGI',
      text: `O roadmap também separa dois termos que se misturam muito:

- **IA "estreita"** (narrow AI): sistemas feitos para tarefas específicas, como classificar imagens ou recomendar itens. É o que existe e o que você vai construir.
- **AGI** (inteligência artificial geral): segundo o roadmap, "a theoretical form of intelligence" capaz de aprender e aplicar conhecimento numa grande variedade de tarefas, no nível humano.

Para o dia a dia de engenharia, o que importa é o comportamento medido do modelo na sua tarefa, não o rótulo. Por isso o curso dá tanto peso a evals.`,
      lab: null,
    },
    {
      title: 'O mapa deste curso',
      text: `O roadmap organiza o caminho em blocos: modelos pré-treinados, LLMs e APIs, prompts, segurança e ética, modelos abertos, embeddings e bancos vetoriais, RAG, agentes, IA multimodal e ferramentas de desenvolvimento. A versão online acrescenta MCP, engenharia de contexto, harness, evals e observabilidade.

A página [Roteiro](#/roteiro) mostra cada tópico do roadmap ao lado das aulas que o cobrem, com o seu progresso, e aponta para fora quando o curso não cobre.`,
      lab: {
        kind: 'quiz',
        params: {
          title: 'O papel',
          questions: [
            { q: 'Segundo o roadmap, o que caracteriza o engenheiro de IA?', options: ['treinar modelos do zero', 'aplicar modelos pré-treinados e ferramentas existentes em produtos', 'pesquisar novas arquiteturas'], answer: 1, why: 'Pesquisadores e engenheiros de ML criam modelos; o engenheiro de IA aplica os que existem.' },
            { q: 'O que o artigo do Latent Space chama de "API line"?', options: ['um limite rígido entre pesquisa e produto', 'uma fronteira permeável: dá para ir à esquerda (ajustar e hospedar modelos) ou à direita (construir sobre APIs)', 'o limite de requisições de uma API'], answer: 1, why: 'O artigo diz que a linha é permeável nos dois sentidos.' },
          ],
        },
      },
      goal: 'Acerte as 2 perguntas.',
      check: (s) => s.total > 0 && s.correct === s.total,
      solve: { correct: 2, total: 2 },
    },
  ],
};

// ---------------------------------------------------------------- módulo: modelos na prática

export const MP: Module = {
  id: 'modelos',
  n: 3,
  title: 'Modelos na prática',
  tagline: 'Escolher entre modelos abertos e fechados, rodar modelos no seu computador e trabalhar com imagem e áudio.',
  lessons: [
    {
      id: 'escolher-modelo',
      title: 'Escolhendo um modelo',
      summary: 'Pré-treinados, abertos ou fechados, e o que ler na ficha técnica: janela, saída, data de corte e preço.',
      lab: { kind: 'context' },
      refs: ['claude-models', 'roadmap', 'ollama-openai'],
      steps: [
        {
          title: 'Modelos pré-treinados',
          text: `Um modelo pré-treinado já aprendeu padrões num grande conjunto de dados e pode ser usado direto ou adaptado. Segundo o roadmap, o pré-treino "reduc[es] the amount of data and computation required to train a new model from scratch".

A primeira escolha é entre **aberto** e **fechado**. Na definição do roadmap, modelos abertos são livres para customizar e trazem transparência e flexibilidade; os fechados são proprietários, mais fáceis de usar, mas limitam modificação e transparência. Na prática: um modelo aberto você baixa e roda onde quiser (próxima aula); um fechado você usa pela API do fornecedor.`,
          lab: null,
        },
        {
          title: 'O que ler na ficha de um modelo',
          text: `A página de modelos da documentação do Claude compara, para cada modelo: latência relativa, preço, janela de contexto, saída máxima e duas datas de corte. A definição da primeira:

> "Reliable knowledge cutoff: The date through which the model's knowledge is most extensive and reliable."

A outra, **training data cutoff**, é "the broader range of data used". Consequência prática: o modelo não sabe o que aconteceu depois dessas datas. Para isso existem RAG e ferramentas.

Um exemplo lido na página em dezembro de 2026: Claude Haiku 5.5 com janela de **1M tokens**, saída máxima de **128K tokens** e as duas datas em junho de 2026. A mesma página dá a escala: "1M tokens is roughly 555k words", e lembra que a Batch API custa 50% menos. Esses números mudam; consulte sempre a ficha atual.

No laboratório, veja como janela, saída e custo se relacionam.`,
        },
        {
          title: 'Como escolher',
          text: `O roadmap resume os critérios: complexidade da tarefa, orçamento e desempenho desejado. Tarefas simples podem pedir modelos menores e mais baratos; problemas complexos se beneficiam de modelos maiores. Avalie precisão, velocidade e generalização, e considere fine-tuning se precisar de desempenho especializado.

Dois conselhos práticos que saem do resto do curso:

- **Meça na sua tarefa**: monte um conjunto de evals e compare modelos nele (módulo Em produção).
- **Evite ficar preso**: APIs compatíveis com a da OpenAI permitem trocar de fornecedor mudando pouco código. O Ollama, por exemplo, expõe uma em \`http://localhost:11434/v1/\`.`,
          lab: null,
        },
        {
          title: 'Verificação',
          text: 'Duas perguntas sobre a escolha de modelos.',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Escolha de modelo',
              questions: [
                { q: 'Seu app precisa responder sobre preços que mudam toda semana. O que resolve?', options: ['um modelo com data de corte mais recente', 'buscar os preços atuais e colocá-los no contexto (RAG ou ferramenta)', 'aumentar a temperatura'], answer: 1, why: 'Qualquer data de corte fica velha; dados que mudam vêm de fora, na hora da pergunta.' },
                { q: 'Qual a diferença entre "reliable knowledge cutoff" e "training data cutoff"?', options: ['são a mesma coisa', 'a primeira é até onde o conhecimento é mais amplo e confiável; a segunda, o intervalo maior de dados usados', 'a segunda é a data de lançamento'], answer: 1, why: 'Definições da página de modelos do Claude.' },
              ],
            },
          },
          goal: 'Acerte as 2 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 2, total: 2 },
        },
      ],
    },
    {
      id: 'modelos-abertos',
      title: 'Modelos abertos: Hugging Face e Ollama',
      summary: 'Achar modelos no Hub, rodá-los localmente com Ollama ou no navegador com Transformers.js.',
      lab: { kind: 'quant' },
      refs: ['hf-hub', 'ollama-api', 'ollama-openai', 'transformersjs', 'hf-inference', 'roadmap'],
      steps: [
        {
          title: 'O Hugging Face Hub',
          text: `O Hub é onde a comunidade publica modelos, datasets e demos. Em dezembro de 2026, a documentação dizia: "It hosts over 3M models, 1M datasets, and 2M AI apps (Spaces)".

- Cada modelo é um **repositório git**: "version-controlled folders", com histórico, diffs e branches.
- Cada um tem um **model card**, para "inform users of each model's limitations and biases". Leia antes de usar: licença, idiomas, dados de treino, avaliações.
- O roadmap lista as **tarefas** típicas: classificação de texto, reconhecimento de entidades, perguntas e respostas, resumo, tradução, e tarefas multimodais como perguntas sobre imagens.`,
          lab: null,
        },
        {
          title: 'Rodar no seu computador: Ollama',
          text: `O Ollama roda LLMs localmente e expõe uma API HTTP. O exemplo da documentação:

\`\`\`bash
curl http://localhost:11434/api/chat -d '{
  "model": "llama3.2",
  "messages": [{ "role": "user", "content": "why is the sky blue?" }],
  "stream": false
}'
\`\`\`

Sem \`"stream": false\`, a resposta vem em streaming, como uma série de objetos JSON. A resposta fica em \`message.content\`. De .NET (exemplo nosso):

\`\`\`csharp
using System.Net.Http.Json;
using System.Text.Json;

var http = new HttpClient { BaseAddress = new Uri("http://localhost:11434") };
var resp = await http.PostAsJsonAsync("/api/chat", new {
    model = "llama3.2",
    messages = new[] { new { role = "user", content = "Por que o céu é azul?" } },
    stream = false
});
using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
Console.WriteLine(doc.RootElement.GetProperty("message").GetProperty("content").GetString());
\`\`\`

O Ollama também tem uma API compatível com a da OpenAI em \`/v1\` ("a subset of the OpenAI API"). O **LM Studio** é a alternativa com interface gráfica para baixar e rodar modelos localmente.

Rodar localmente dá controle sobre dados e custo, mas o modelo precisa caber na memória. No laboratório, veja quanto um modelo de 8B ocupa em cada precisão (pesos, cache KV e uma margem).`,
          goal: 'Escolha o modelo de 8B em 4 bits e compare o total com a memória da sua placa de vídeo.',
          check: (s) => s.model === '8B' && s.precision === '4' && s.fits === true,
          solve: { model: '8B', precision: '4', fits: true },
        },
        {
          title: 'No navegador e pela API',
          text: `O **Transformers.js** roda modelos "directly in your browser, with no need for a server". Por baixo, usa o ONNX Runtime; no navegador, roda na CPU via WASM por padrão, ou na GPU com \`device: 'webgpu'\` (que a documentação chama de "still experimental in many browsers"). O exemplo da documentação:

\`\`\`javascript
import { pipeline } from '@huggingface/transformers';

const pipe = await pipeline('sentiment-analysis');
const out = await pipe('I love transformers!');
// [{'label': 'POSITIVE', 'score': 0.999817686}]
\`\`\`

Para não hospedar nada, o \`InferenceClient\` da biblioteca \`huggingface_hub\` "aims to provide a unified experience to perform inference": o mesmo cliente fala com provedores de inferência, com endpoints dedicados ou com servidores locais como Ollama e vLLM.

\`\`\`python
from huggingface_hub import InferenceClient
messages = [{"role": "user", "content": "What is the capital of France?"}]
client = InferenceClient("meta-llama/Meta-Llama-3-8B-Instruct")
client.chat_completion(messages, max_tokens=100)
\`\`\``,
          lab: null,
        },
      ],
    },
    {
      id: 'multimodal',
      title: 'IA multimodal: imagem e áudio',
      summary: 'Imagens viram tokens, difusão gera imagens a partir de ruído e o Whisper transcreve fala.',
      lab: { kind: 'vision' },
      refs: ['claude-vision', 'p-whisper', 'whisper-gh', 'p-ddpm', 'transformersjs', 'roadmap'],
      steps: [
        {
          title: 'Imagens também são tokens',
          text: `Um modelo multimodal combina texto com imagem, áudio ou vídeo. Na entrada, a imagem também vira tokens. A documentação de visão do Claude dá a conta: a imagem é dividida em blocos de 28×28 pixels, e

> "An image, therefore, costs ⌈width / 28⌉ × ⌈height / 28⌉ visual tokens."

Outros limites da mesma página: formatos JPEG, PNG, GIF e WebP (de GIF animado, só o primeiro quadro); no máximo 8000×8000 px; até 10 MB por imagem na API. E uma dica: "Claude works best when images come before text."

Imagem maior custa mais e nem sempre ajuda. Muitas vezes, reduzir antes de enviar mantém o que importa.`,
          goal: 'Leve a captura de tela a no máximo 1.000 tokens, sem reduzi-la abaixo de 50% do tamanho.',
          check: (s) => s.preset === 'tela' && s.tokens <= 1000 && s.scale >= 50,
          solve: { preset: 'tela', tokens: 700, scale: 50 },
          hint: 'A 50%, a tela fica com 960×540.',
        },
        {
          title: 'Gerar imagens',
          text: `O roadmap cita as famílias de modelos geradores de imagem: GANs, VAEs e, mais recentemente, modelos como DALL-E e Stable Diffusion.

Os modelos de **difusão** vêm do paper *Denoising Diffusion Probabilistic Models* (Ho, Jain e Abbeel, 2020). Em resumo nosso: no treino, o modelo vê imagens recebendo ruído aos poucos e aprende a desfazer cada passo; para gerar, começa de ruído puro e remove o ruído passo a passo, guiado pelo texto do pedido.`,
          lab: null,
        },
        {
          title: 'Áudio e vídeo',
          text: `**Fala para texto**: o Whisper, da OpenAI, foi treinado com "680,000 hours of multilingual and multitask supervision" e transcreve "in a zero-shot transfer setting without the need for any fine-tuning" (paper *Robust Speech Recognition via Large-Scale Weak Supervision*, 2022). O README descreve um modelo Transformer sequence-to-sequence que processa o áudio "with a sliding 30-second window". O código é aberto (licença MIT).

**Texto para fala** (TTS) faz o caminho inverso: leitores de tela, assistentes de voz, narração.

**Vídeo**: o roadmap descreve a compreensão de vídeo como analisar "both visual and audio content", para resumos, moderação e indexação de trechos.

O Transformers.js roda reconhecimento de fala e TTS no navegador.`,
          lab: {
            kind: 'quiz',
            params: {
              title: 'Multimodal',
              questions: [
                { q: 'Quantos tokens visuais custa uma imagem de 1000×1000 px, pela fórmula do Claude?', options: ['1.000', '1.296', '1.000.000'], answer: 1, why: '⌈1000/28⌉ = 36; 36 × 36 = 1.296.' },
                { q: 'Com quantas horas de áudio o Whisper foi treinado, segundo o paper?', options: ['6.800', '68.000', '680.000'], answer: 2, why: '"680,000 hours of multilingual and multitask supervision".' },
              ],
            },
          },
          goal: 'Acerte as 2 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 2, total: 2 },
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------- RAG: bancos vetoriais

export const L_VETORIAL: Lesson = {
  id: 'bancos-vetoriais',
  title: 'Bancos vetoriais e busca aproximada',
  summary: 'Busca exata vs. aproximada, o grafo do HNSW, pgvector e Faiss, e quando dispensar frameworks.',
  lab: { kind: 'ann' },
  refs: ['p-hnsw', 'pgvector', 'faiss', 'roadmap', 'effective-agents'],
  steps: [
    {
      title: 'Exata ou aproximada',
      text: `Um banco vetorial guarda embeddings e acha os mais parecidos com o da consulta. A busca **exata** compara a consulta com todos os vetores: com milhões, fica lenta. Índices de vizinhos mais próximos **aproximados** (ANN) comparam só uma parte e trocam um pouco de recall por muita velocidade.

O README do pgvector deixa a troca explícita: sem índice, "pgvector performs exact nearest neighbor search, which provides perfect recall"; com um índice aproximado, "you will see different results for queries".

No laboratório, 500 pontos e quatro consultas. Com poucas ligações por ponto, a busca no grafo erra vizinhos (pontos vermelhos).`,
    },
    {
      title: 'HNSW: um grafo navegável',
      text: `O índice mais usado hoje é o **HNSW** (*Hierarchical Navigable Small World*, Malkov e Yashunin, 2016). Ele constrói "a multi-layer structure consisting from hierarchical set of proximity graphs (layers)"; a busca começa na camada de cima, com saltos longos, e desce refinando. O paper relata "logarithmic complexity scaling".

Dois parâmetros aparecem em todas as implementações:

- **M**: ligações por ponto. No pgvector, \`m\` é "the max number of connections per layer (16 by default)".
- **ef**: o tamanho da lista de candidatos. Na construção, \`ef_construction\` (64 por padrão); na consulta, \`hnsw.ef_search\` (40 por padrão).

Mais M e mais ef: mais recall, mais memória e mais tempo. O laboratório tem uma camada só, a ideia base, e conta quantas distâncias cada busca calcula.`,
      goal: 'Chegue a 100% de recall@10 nas 4 consultas calculando no máximo 100 das 500 distâncias.',
      check: (s) => s.minRecall === 1 && s.maxEvaluated <= 100,
      solve: { minRecall: 1, maxEvaluated: 93 },
      hint: 'Duas ligações por ponto é pouco; ef alto demais visita pontos à toa.',
    },
    {
      title: 'Na prática: pgvector e Faiss',
      text: `No **pgvector**, a busca é SQL. Os operadores: \`<->\` distância L2, \`<#>\` produto interno negativo, \`<=>\` distância de cosseno. Os dois tipos de índice:

\`\`\`sql
CREATE INDEX ON items USING hnsw (embedding vector_l2_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX ON items USING ivfflat (embedding vector_l2_ops) WITH (lists = 100);
\`\`\`

O README compara: o HNSW tem melhor relação velocidade/recall, "but has slower build times and uses more memory"; o IVFFlat constrói mais rápido e usa menos memória, e deve ser criado depois que a tabela já tem dados. Um cuidado: com índices aproximados, "filtering is applied after the index is scanned", então um \`WHERE\` muito seletivo pode devolver menos linhas que o esperado.

O **Faiss** é "a library for efficient similarity search and clustering of dense vectors", da Meta. Os índices têm nomes diretos: \`IndexFlatL2\` (exato), \`IndexIVFFlat\`, \`IndexHNSWFlat\` e \`IndexPQ\` (quantização de produto, para comprimir vetores).

O roadmap lista bancos populares e sugere escolher um: Chroma, Pinecone, Weaviate, FAISS, LanceDB, Qdrant, Supabase e MongoDB Atlas.`,
      lab: null,
    },
    {
      title: 'Framework ou SDK direto?',
      text: `LangChain e LlamaIndex facilitam montar um RAG, mas o roadmap lembra que "you don't have to necessarily learn and use them": sabendo as etapas (chunking, embeddings, banco vetorial, busca e geração), dá para usar o SDK de cada peça diretamente.

O artigo *Building effective agents*, da Anthropic, vai na mesma linha:

> "We suggest that developers start by using LLM APIs directly: many patterns can be implemented in a few lines of code. If you do use a framework, ensure you understand the underlying code."`,
      lab: null,
    },
  ],
};

// ---------------------------------------------------------------- produção: ética e moderação

export const L_ETICA: Lesson = {
  id: 'seguranca-etica',
  title: 'Ética, moderação e boas práticas de segurança',
  summary: 'Viés e justiça, APIs de moderação e a lista de práticas de segurança de um provedor de modelos.',
  lab: { kind: 'guardrails' },
  refs: ['openai-safety', 'openai-moderation', 'hf-hub', 'roadmap', 'owasp'],
  steps: [
    {
      title: 'Viés e justiça',
      text: `O roadmap define o problema: viés pode vir de "imbalanced training data, flawed assumptions, or biased algorithms", levando a tratamento injusto de grupos. As mitigações que ele cita: dados mais diversos, restrições de justiça no treino e monitoramento contínuo em produção.

Na prática de quem usa modelos prontos: leia o model card (no Hugging Face, ele existe para informar "limitations and biases"), inclua casos de grupos diferentes nos seus evals e acompanhe as saídas em produção.`,
      lab: null,
    },
    {
      title: 'A lista de um provedor',
      text: `A página *Safety best practices* da OpenAI é a origem de vários tópicos do roadmap. As práticas, com os títulos da página:

- **Moderation API**: gratuita ("The moderation endpoint is free to use"). O modelo \`omni-moderation-latest\` classifica texto e imagem em 13 categorias (assédio, ódio, conteúdo ilícito, automutilação, sexual, violência e subcategorias) e devolve \`flagged\`, \`categories\` e \`category_scores\`.
- **Adversarial testing**: atacar o próprio app, inclusive com injeção de prompt.
- **Human in the loop**: revisão humana antes de usar a saída, sobretudo em domínios de alto risco e em código gerado.
- **Prompt engineering**: restringir tema e tom; exemplos ajudam.
- **Know your customer**: usuários cadastrados e autenticados.
- **Constrain user input and limit output tokens**: limitar o tamanho da entrada ajuda contra injeção; limitar a saída reduz abuso.
- **Allow users to report issues** e **Understand and communicate limitations**.
- **Safety identifiers**: um identificador estável por usuário. "Hash the username or email address to avoid sending personal information."

As ideias valem para qualquer fornecedor. No laboratório, as mesmas camadas aparecem como middleware em volta do modelo.`,
    },
    {
      title: 'Verificação',
      text: 'Duas perguntas sobre as práticas de segurança.',
      lab: {
        kind: 'quiz',
        params: {
          title: 'Ética e segurança',
          questions: [
            { q: 'Como mandar um identificador de usuário ao provedor sem expor dados pessoais?', options: ['mandar o e-mail em texto puro', 'mandar um hash do usuário ou e-mail', 'não mandar nada nunca'], answer: 1, why: '"Hash the username or email address to avoid sending personal information."' },
            { q: 'Por que limitar o tamanho da entrada do usuário?', options: ['para economizar só no custo', 'ajuda a evitar injeção de prompt, além de custo', 'porque modelos não aceitam textos longos'], answer: 1, why: 'A página de boas práticas liga o limite de entrada à defesa contra injeção.' },
          ],
        },
      },
      goal: 'Acerte as 2 perguntas.',
      check: (s) => s.total > 0 && s.correct === s.total,
      solve: { correct: 2, total: 2 },
    },
  ],
};

// ---------------------------------------------------------------- passos extras em aulas existentes

export const EXTRA_STEPS: { lesson: string; refs: string[]; step: Step }[] = [
  {
    lesson: 'embeddings',
    refs: ['roadmap'],
    step: {
      title: 'Para que mais servem embeddings',
      text: `Além de alimentar o RAG, o roadmap lista quatro usos de embeddings:

- **Busca semântica**: achar pelo sentido, mesmo sem as mesmas palavras.
- **Recomendação**: itens com vetores próximos aos que o usuário já consumiu.
- **Detecção de anomalias**: o que fica longe de tudo no espaço vetorial é suspeito (fraude, segurança, controle de qualidade).
- **Classificação**: treinar um classificador simples, como regressão logística, sobre os vetores.

Todos usam a mesma operação que você viu aqui: medir a distância entre vetores.`,
    },
  },
  {
    lesson: 'o-que-e-rag',
    refs: ['roadmap'],
    step: {
      title: 'RAG ou fine-tuning?',
      text: `Os dois melhoram um modelo, mas de jeitos diferentes. Na comparação do roadmap: fine-tuning adapta o modelo a uma tarefa e fica "limited to the knowledge present in the training data"; RAG busca informação na hora e acessa dados atualizados. A conclusão do roadmap: fine-tuning para tarefas especializadas e estáveis; RAG para tarefas dinâmicas, que pedem respostas baseadas em fatos atuais.

Regra prática: fine-tuning ensina **como** responder (formato, estilo, domínio); RAG entrega **o que** responder. Dá para combinar os dois.`,
      lab: null,
    },
  },
  {
    lesson: 'amostragem',
    refs: ['roadmap'],
    step: {
      title: 'Penalidades de repetição',
      text: `Algumas APIs têm parâmetros que desencorajam o modelo a se repetir, reduzindo a probabilidade de tokens já usados. O roadmap descreve dois:

- **frequency penalty**: cresce com o número de vezes que o token já apareceu;
- **presence penalty**: aplica o mesmo desconto a qualquer token que já apareceu, uma vez ou várias.

Como temperatura e top-p, mexem na distribuição antes do sorteio. Nem toda API oferece; consulte a documentação do fornecedor.`,
    },
  },
  {
    lesson: 'evals',
    refs: ['anthropic-evals'],
    step: {
      title: 'Três tipos de avaliador',
      text: `O artigo *Demystifying evals for AI agents* (Anthropic, janeiro de 2026) resume:

> "Agent evaluations typically combine three types of graders: code-based, model-based, and human."

- **Por código**: comparação de texto, testes, análise estática, conferir o resultado ou as chamadas de ferramenta. Rápidos, baratos, reproduzíveis; frágeis para respostas abertas.
- **Por modelo**: um LLM juiz com rubrica, comparação em pares ou consenso de vários juízes. Captam nuance, mas não são determinísticos, custam mais e precisam ser calibrados com humanos.
- **Humanos**: especialistas, amostragem, testes A/B. Padrão-ouro e referência para calibrar os outros, mas caros e lentos.`,
    },
  },
];
