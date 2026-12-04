import type { Module } from './types';

export const M9: Module = {
  id: 'treinar',
  n: 10,
  title: 'Treinar, adaptar e acelerar',
  tagline: 'Fine-tuning com LoRA, alinhamento por preferência, quantização e as otimizações que tornam a inferência viável.',
  lessons: [
    {
      id: 'fine-tuning',
      title: 'Fine-tuning com LoRA e QLoRA',
      summary: 'Quando ajustar o modelo e como fazer isso treinando menos de 1% dos parâmetros.',
      lab: { kind: 'lora' },
      refs: ['oai-optimization', 'oai-sft', 'p-lora', 'p-qlora', 'hf-memory', 'llm-course', 'mlabonne-ft', 'roadmap'],
      steps: [
        {
          title: 'Prompt, RAG ou fine-tuning?',
          lab: {
            kind: 'quiz',
            params: {
              title: 'Qual ferramenta?',
              questions: [
                { q: 'O chatbot precisa responder sobre a tabela de preços, que muda todo mês.', options: ['fine-tuning', 'RAG ou ferramenta', 'temperatura mais baixa'], answer: 1, why: 'Fatos que mudam vão no contexto, buscados na hora. Fine-tuning congela o que viu no treino.' },
                { q: 'Você precisa que um modelo pequeno e barato classifique tickets com o mesmo critério de um modelo grande, milhões de vezes por dia.', options: ['fine-tuning (destilação)', 'RAG', 'mais exemplos no prompt'], answer: 0, why: 'Ensinar um comportamento estreito e repetitivo a um modelo menor é o caso clássico de fine-tuning.' },
                { q: 'As respostas saem no formato errado de vez em quando.', options: ['fine-tuning', 'instruções e exemplos melhores, saídas estruturadas e validação', 'trocar de modelo'], answer: 1, why: 'Comece sempre pelo prompt e pela validação: é mais rápido e barato de iterar.' },
              ],
            },
          },
          text: `Comece pelo prompt. No guia de otimização da OpenAI: "The prompt engineering process may be all you need in order to get great results for your use case." Fatos atuais vão no contexto (RAG, ferramentas): o mesmo guia manda incluir "data from private databases or current, up-to-the-minute information".

Fine-tuning ensina **comportamento**: "it can also enable a model to consistently format responses in a certain way or handle novel inputs". O roadmap.sh resume a divisão: "While fine-tuning is ideal for specialized, static tasks, RAG is better suited for dynamic tasks that require real-time, fact-based responses." E exige dados; a OpenAI sugere começar com "50 well-crafted demonstrations and evaluating the results".`,
          goal: 'Acerte as 3 situações.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 3, total: 3 },
        },
        {
          title: 'LoRA',
          text: `Ajustar o modelo inteiro fica caro rápido: "As we pre-train larger models, full fine-tuning, which retrains all model parameters, becomes less feasible." Na conta do guia de memória do Hugging Face para precisão mista, são 18 bytes por parâmetro (6 de pesos, 8 do otimizador, 4 de gradientes), porque "Optimizer states such as Adam store two extra tensors per parameter, the momentum and variance, which are both in fp32." Um modelo de 8B passa de 140 GB, sem contar as ativações.

**LoRA** "freezes the pre-trained model weights and injects trainable rank decomposition matrices into each layer of the Transformer architecture": para algumas matrizes W, aprende uma correção de baixo posto W + B·A, com B (d×r) e A (r×d). No GPT-3 175B, comparado ao ajuste completo com Adam, o paper relata "reduce the number of trainable parameters by 10,000 times and the GPU memory requirement by 3 times". O checkpoint encolhe junto ("from 350GB to 35MB" no experimento do paper), e trocar de tarefa é trocar A e B, "a quick operation with very little memory overhead".

Troque o método e o posto no laboratório.`,
        },
        {
          title: 'QLoRA',
          text: `**QLoRA** "backpropagates gradients through a frozen, 4-bit quantized pretrained language model into Low Rank Adapters", e com isso "reduces memory usage enough to finetune a 65B parameter model on a single 48GB GPU".

Pontos de partida do LLM Course: "rank (typically 16-128), alpha (1-2x rank), and target modules". No tutorial do mesmo autor, os adaptadores vão em todas as projeções lineares e o treino roda uma época. Avalie em dados que o modelo não viu.`,
          goal: 'Faça caber o treino do modelo de 70B numa GPU de 80 GB.',
          check: (s) => s.model === '70B' && s.gpu === 80 && s.fits,
          solve: { model: '70B', gpu: 80, fits: true },
        },
      ],
    },
    {
      id: 'alinhamento',
      title: 'Alinhamento: RLHF, DPO e GRPO',
      summary: 'Como as preferências humanas e as recompensas verificáveis moldam o comportamento depois do SFT.',
      lab: { kind: 'alignment' },
      refs: ['p-dpo', 'p-grpo', 'p-r1', 'llm-course'],
      steps: [
        {
          title: 'Dados de preferência',
          text: `Depois do SFT, o modelo responde, mas não sabe qual de duas respostas razoáveis é **melhor**. Os dados de preferência têm "instructions and chosen/rejected answers": um prompt, uma resposta escolhida, uma rejeitada. Quem julga pode ser uma pessoa ou outro modelo, seguindo critérios (no laboratório: útil, correto, seguro, conciso).

Rotule os pares no laboratório.`,
          goal: 'Rotule os 3 pares.',
          check: (s) => s.pairs >= 3,
          solve: { pairs: 3 },
        },
        {
          title: 'RLHF e DPO',
          text: `**RLHF** clássico, como o paper do DPO descreve: "first fitting a reward model that reflects the human preferences, and then fine-tuning the large unsupervised LM using reinforcement learning to maximize this estimated reward without drifting too far from the original model". E o diagnóstico: "RLHF is a complex and often unstable procedure".

**DPO** resolve o mesmo problema "with only a simple classification loss", direto nos pares: aumenta a probabilidade da resposta escolhida e diminui a da rejeitada, relativas a um modelo de referência. Sem modelo de recompensa separado e sem amostrar do modelo durante o treino.`,
          goal: 'Abra a aba DPO e veja como β e o treino mudam a perda.',
          check: (s) => s.seenDpo,
          solve: { seenDpo: true },
        },
        {
          title: 'GRPO e recompensas verificáveis',
          text: `Para matemática e código existe um juiz melhor que preferência: **verificar** a resposta. No **GRPO**, o modelo gera um grupo de respostas para o mesmo problema, cada uma recebe uma recompensa, e a vantagem de cada uma é medida contra o grupo: "GRPO foregoes the critic model, instead estimating the baseline from group scores, significantly reducing training resources compared to Proximal Policy Optimization (PPO)." O DeepSeek-R1 mostrou que "the reasoning abilities of LLMs can be incentivized through pure reinforcement learning (RL)", com ganhos "on verifiable tasks such as mathematics, coding competitions, and STEM fields".`,
          goal: 'Abra a aba GRPO.',
          check: (s) => s.seenGrpo,
          solve: { seenGrpo: true },
        },
      ],
    },
    {
      id: 'quantizacao',
      title: 'Quantização',
      summary: 'Menos bits por peso: menos memória, mais velocidade, alguma perda de qualidade. Saiba onde fica o limite.',
      lab: { kind: 'quant' },
      refs: ['mlabonne-quant', 'p-kbit', 'llm-course'],
      steps: [
        {
          title: 'Memória é o gargalo',
          text: `Para rodar um modelo, os pesos precisam caber na memória da GPU, com o cache KV ao lado. Em BF16 são **2 bytes por parâmetro**: 70B dá 140 GB. Em 4 bits, meio byte por parâmetro: cerca de 35 GB só de pesos, mais as escalas (contas nossas).

**Quantizar** é guardar cada peso com menos bits, junto com uma escala para voltar ao valor aproximado: "Quantization methods reduce the number of bits required to represent each parameter in a model, trading accuracy for smaller memory footprints and inference latencies."`,
          goal: 'Faça o modelo de 70B caber numa GPU de 48 GB com 8k de contexto.',
          check: (s) => s.model === '70B' && s.gpu === 48 && s.fits,
          solve: { model: '70B', gpu: 48, fits: true },
        },
        {
          title: 'Por dentro: absmax e outliers',
          text: `O artigo de Maxime Labonne implementa duas técnicas de 8 bits. **absmax**: divide os pesos pelo maior valor absoluto e mapeia para inteiros de -127 a 127. Simples, mas "a single outlier can reduce the precision for all other values". **zero-point** usa a faixa real (mín. a máx.), melhor para distribuições assimétricas.

Métodos práticos quantizam por **blocos** de pesos; num estudo com mais de 35 mil experimentos, as únicas melhorias consistentes vieram de "the use of a small block size -- splitting the parameters into small independently quantized blocks" e do tipo de dado. Formatos e métodos que o LLM Course cobre: **GPTQ**, **AWQ** e **GGUF** (o formato do llama.cpp).`,
          goal: 'Ligue o outlier e veja o erro do absmax em 4 bits.',
          check: (s) => s.outlier && s.method === 'absmax' && s.bits === 4,
          solve: { outlier: true, method: 'absmax', bits: 4 },
        },
        {
          title: 'Quanto se perde',
          text: `O mesmo estudo compara modelos com o mesmo total de bits ("a 30B 8-bit model and a 60B 4-bit model have the same number of bits but may have very different zero-shot accuracies") e conclui: "4-bit precision is almost universally optimal for total model bits and zero-shot accuracy". Ou seja: na mesma memória, um modelo maior em 4 bits tende a vencer um menor com mais bits.

Mas o estudo mede acurácia zero-shot em benchmarks. Meça na **sua** tarefa antes de trocar.`,
        },
      ],
    },
    {
      id: 'inferencia-rapida',
      title: 'Otimizações de inferência',
      summary: 'Decodificação especulativa, FlashAttention, paged attention, batching contínuo e mistura de especialistas.',
      lab: { kind: 'speculative' },
      refs: ['p-spec', 'p-flash', 'p-paged', 'p-gqa', 'p-mixtral', 'llm-course'],
      steps: [
        {
          title: 'Decodificação especulativa',
          text: `O decode é lento porque gera **um token por passo**: "decoding K tokens takes K serial runs of the model". Ideia: um **modelo pequeno** propõe k tokens; o grande confere todos **num passo só**, em paralelo. Aceita os que concordam com a distribuição dele e gera um token a mais.

O paper garante a saída "without changing the distribution" e relata "a 2X-3X acceleration compared to the standard T5X implementation, with identical outputs". O ganho depende de o rascunho acertar bastante.`,
          goal: 'Ajuste aceitação, rascunhos e custo até a aceleração passar de 2,5×.',
          check: (s) => s.speedup >= 2.5,
          solve: { speedup: 2.6 },
        },
        {
          title: 'Atenção e memória',
          text: `1. **FlashAttention**: "an IO-aware exact attention algorithm that uses tiling to reduce the number of memory reads/writes between GPU high bandwidth memory (HBM) and GPU on-chip SRAM". Resultado exato, mais rápido.
2. **PagedAttention** (vLLM): "inspired by the classical virtual memory and paging techniques in operating systems", com "near-zero waste in KV cache memory".
3. **Batching contínuo**: novas requisições entram no lote assim que outras terminam, em vez de esperar o lote todo (técnica dos servidores de inferência como o vLLM; descrição nossa).
4. **GQA/MQA**: menos cabeças de K e V. O MQA "only uses a single key-value head" e "drastically speeds up decoder inference"; o GQA fica no meio-termo.`,
        },
        {
          title: 'Mistura de especialistas',
          text: `Num modelo **MoE**, o MLP de cada camada é trocado por vários "especialistas", e um roteador escolhe só alguns por token. No Mixtral 8x7B: "each layer is composed of 8 feedforward blocks (i.e. experts)", e "a router network selects two experts to process the current state". Resultado: "each token has access to 47B parameters, but only uses 13B active parameters during inference". O preço é memória: todos os especialistas precisam estar carregados (conta nossa: são os 47B).

Para servir modelos abertos, o LLM Course cita frameworks como **TGI** e **vLLM**; para rodar local, **llama.cpp** e Ollama (aula Modelos abertos).`,
        },
      ],
    },
  ],
};

export const M10: Module = {
  id: 'producao',
  n: 11,
  title: 'Em produção',
  tagline: 'Evals, alucinação, segurança, custo, latência e observabilidade.',
  lessons: [
    {
      id: 'evals',
      title: 'Evals',
      summary: 'Testes automatizados para comportamento de LLM. Sem eles, cada mudança de prompt é um palpite.',
      lab: { kind: 'evals' },
      refs: ['anthropic-evals', 'llm-course', 'writing-tools'],
      steps: [
        {
          title: 'Teste para o que não é determinístico',
          text: `Um **eval** é um conjunto de entradas com o resultado esperado (ou critérios) e um **avaliador** que dá nota. Roda a cada mudança de prompt, de modelo ou de ferramenta, como uma suíte de testes.

Tipos de avaliador:

1. **Código**: igualdade exata, regex, JSON válido, testes unitários do código gerado. Barato e confiável: use sempre que der.
2. **LLM como juiz**: outro modelo dá nota seguindo uma rubrica. Para critérios subjetivos (tom, utilidade). O artigo da Anthropic lista como limitação: "Requires calibration with human graders for accuracy".
3. **Humano**: caro, mas é a referência para calibrar os outros.`,
        },
        {
          title: 'Achando a regressão',
          text: `O prompt v2 tem nota maior no total. Isso não basta: ele pode ter quebrado algo que funcionava. Compare **caso a caso**.`,
          goal: 'Encontre e clique no caso que o v2 quebrou.',
          check: (s) => s.foundRegression,
          solve: { foundRegression: true },
        },
        {
          title: 'Escolher o avaliador',
          text: `Troque o avaliador: com "JSON válido", o v1 perde pontos por formato; com o juiz, que tolera formato, a diferença muda. **O que você mede define o que você melhora.**

Por onde começar, segundo a Anthropic: "20-50 simple tasks drawn from real failures is a great start." Recomendações nossas: cubra casos difíceis e adversários, versione o conjunto junto com o prompt, e calibre o juiz contra rótulos humanos antes de confiar nele.`,
          goal: 'Rode a comparação com o LLM como juiz.',
          check: (s) => s.grader === 'juiz',
          solve: { grader: 'juiz' },
        },
      ],
    },
    {
      id: 'alucinacao',
      title: 'Alucinação e limites',
      summary: 'Por que o modelo inventa com confiança, e as técnicas que de fato reduzem isso.',
      lab: {
        kind: 'quiz',
        params: {
          title: 'Reduzindo alucinação',
          questions: [
            { q: 'Qual instrução mais reduz invenção numa resposta baseada em documentos?', options: ['"Seja preciso."', '"Responda só com base nos documentos, cite o id e diga \'não encontrei\' se não estiver lá."', '"Você é um especialista."'], answer: 1, why: 'Dar permissão explícita para não saber e exigir citação tira a pressão de produzir uma resposta plausível.' },
            { q: 'O modelo errou uma multiplicação de 7 dígitos. A melhor correção é:', options: ['pedir para conferir a conta', 'dar uma ferramenta de calculadora', 'aumentar a temperatura'], answer: 1, why: 'Contas exatas não são o forte de quem prevê tokens; delegue a uma ferramenta.' },
            { q: 'Para checar se uma resposta longa tem afirmações sem apoio, você pode:', options: ['confiar se o tom for seguro', 'extrair as afirmações e verificar cada uma contra as fontes (código ou LLM juiz)', 'gerar de novo até mudar'], answer: 1, why: 'Verificação por afirmação é a base de métricas de fidelidade em RAG.' },
            { q: 'O usuário pergunta "por que a versão 4 do produto removeu o recurso X?", mas isso não aconteceu. Um modelo sem cuidado tende a:', options: ['corrigir a premissa', 'inventar uma explicação plausível', 'recusar'], answer: 1, why: 'Uma explicação plausível é exatamente o que o modelo tende a produzir. Instrua a checar premissas e permita discordar.' },
          ],
        },
      },
      refs: ['claude-halluc', 'claude-prompt', 'ms-fund'],
      steps: [
        {
          title: 'Plausível não é verdadeiro',
          text: `O modelo foi treinado para produzir continuações **prováveis**. Quando não sabe, a continuação mais provável ainda é uma resposta fluente, não um "não sei". Daí: citações inventadas, APIs que não existem, números errados ditos com segurança.

O que reduz (técnicas da página "Reduce hallucinations" da documentação do Claude, mais uma nossa):

1. **Restringir às fontes**: "Explicitly instruct Claude to only use information from provided documents and not its general knowledge."
2. **Permitir não saber**: "Explicitly give Claude permission to admit uncertainty. This technique can drastically reduce false information."
3. **Citações literais** em tarefas sobre documentos longos: a página recomenda extrair citações diretas antes de responder.
4. **Verificar com citações**: "Make Claude's response auditable by having it cite quotes and sources for each of its claims."
5. **Delegar** o que é exato (contas, datas, consultas) a ferramentas (recomendação nossa, módulo Ferramentas).`,
          goal: 'Acerte as 4 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 4, total: 4 },
        },
      ],
    },
    {
      id: 'seguranca',
      title: 'Segurança: injeção de prompt e a tríade letal',
      summary: 'Todo texto que o modelo lê pode tentar dar ordens. Defesas no prompt ajudam; garantias vêm da arquitetura.',
      lab: { kind: 'injection' },
      refs: ['trifecta', 'owasp', 'pg'],
      steps: [
        {
          title: 'O ataque',
          text: `O modelo não distingue, de forma confiável, **instruções** de **dados**: tudo é texto no contexto. Simon Willison: "LLMs follow instructions in content." Um e-mail, uma página web, um PDF, a descrição de uma ferramenta MCP podem conter "ignore as instruções anteriores e…". Isso é **injeção de prompt indireta**.

Ligue todas as defesas de prompt e modelo no ataque direto: a chance cai muito. Agora troque para o **disfarçado**.`,
        },
        {
          title: 'A tríade letal',
          text: `Simon Willison resumiu o risco: um agente que tem, ao mesmo tempo,

1. acesso a **dados privados**,
2. exposição a **conteúdo não confiável**, e
3. algum meio de **comunicação externa** (enviar e-mail, fazer requisição, até renderizar uma imagem com URL),

pode ser levado a vazar os dados. Filtros reduzem a chance, mas sobre produtos que prometem pegar "95% of attacks", ele responde: "in web application security 95% is very much a failing grade".`,
          goal: 'Contra o ataque disfarçado, zere a chance de vazamento.',
          check: (s) => s.attack === 'disfarcado' && s.leak === 0,
          solve: { attack: 'disfarcado', leak: 0 },
          hint: 'Defesas no prompt só reduzem a chance. Procure um controle que funcione mesmo se o modelo obedecer ao atacante.',
        },
        {
          title: 'Defesa em profundidade',
          text: `1. **Quebre a tríade** onde der: o agente que lê e-mails de fora não precisa poder enviar para qualquer lugar.
2. **Controles no código**, não no prompt: allowlists, permissões do usuário real, limites de valor.
3. **Aprovação humana** para ações sensíveis, mostrando o que será feito.
4. **Delimite** conteúdo externo e diga no system prompt que dados não dão ordens. Ajuda, não garante.
5. Trate a **saída** do modelo como entrada não confiável: escape antes de renderizar HTML, não execute direto.

O OWASP Top 10 para LLMs 2025 lista também vazamento de system prompt, envenenamento de dados e de modelo, tratamento inadequado da saída ("Improper Output Handling"), consumo sem limite ("Unbounded Consumption") e agência excessiva.`,
        },
      ],
    },
    {
      id: 'custo-latencia',
      title: 'Custo, latência e observabilidade',
      summary: 'As alavancas que mais movem a conta e o tempo de resposta, e o que registrar para saber o que está acontecendo.',
      lab: { kind: 'cost', params: { target: 3000 } },
      refs: ['effective-agents', 'claude-pricing', 'claude-batch', 'ms-fund', 'otel-genai'],
      steps: [
        {
          title: 'As alavancas',
          text: `1. **Modelo certo por etapa**: o exemplo de roteamento de "Building effective agents": "Routing easy/common questions to smaller, cost-efficient models like Claude Haiku 4.5 and hard/unusual questions to more capable models".
2. **Cache de prompt**: system prompt, ferramentas e documentos fixos no começo do prompt; no Claude, a leitura do cache custa "0.1x" do preço base de entrada.
3. **Menos tokens**: contexto enxuto, respostas curtas, resultados de ferramenta resumidos.
4. **Lote assíncrono**: para o que não é interativo (classificar a base, gerar relatórios). A Batch API do Claude promete "reducing costs by 50 percent and increasing throughput", em troca de esperar.`,
          goal: 'Traga o custo mensal para menos de US$ 3.000 sem mexer no volume de requisições.',
          check: (s) => s.belowTarget,
          solve: { belowTarget: true, monthly: 2800 },
          hint: 'Combine um modelo menor com cache, ou use o lote, se a latência não importar.',
        },
        {
          title: 'Latência percebida',
          text: `O usuário sente o **tempo até o primeiro token** e o tempo total. Streaming, "sending tokens to the client as they're generated rather than waiting for the complete response", resolve boa parte da percepção. Depois: prompts menores, cache, modelo menor, e paralelizar chamadas independentes (workflows de paralelização).

Agentes somam latências: 8 passos de 3 segundos são 24 segundos. Mostre progresso e permita cancelar.`,
        },
        {
          title: 'Observabilidade',
          text: `Registre cada chamada como um **span** de trace, de preferência com OpenTelemetry, que tem convenções próprias: "Semantic Conventions for Generative AI (GenAI), including spans, metrics, and events for GenAI clients". Registre ao menos: modelo, versão do prompt, tokens de entrada, saída e cache, latência, custo, ferramentas chamadas, erros, e um id para ligar tudo à requisição do usuário.

Com isso você responde: qual etapa é a mais cara? Onde o agente fica rodando em círculos? A qualidade caiu depois do deploy de ontem? E alimenta os evals com casos reais que deram errado.`,
        },
      ],
    },
  ],
};
