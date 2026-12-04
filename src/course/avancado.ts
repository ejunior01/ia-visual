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
      refs: ['p-lora', 'llm-course', 'hf-course'],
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
          text: `A ordem de tentativa é quase sempre: **prompt bem feito → RAG/ferramentas → fine-tuning**.

Fine-tuning brilha para ensinar **comportamento** (formato, estilo, um domínio estreito, uma tarefa repetida milhões de vezes num modelo menor), não para ensinar **fatos** que mudam. E exige dados: centenas a milhares de exemplos bons.`,
          goal: 'Acerte as 3 situações.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 3, total: 3 },
        },
        {
          title: 'LoRA',
          text: `Treinar um modelo inteiro exige guardar pesos, gradientes e estados do otimizador: cerca de **16 bytes por parâmetro**. Um modelo de 8B pede mais de 120 GB.

**LoRA** congela os pesos e aprende, para algumas matrizes W, uma correção de baixo posto: W + B·A, com B (d×r) e A (r×d), e r pequeno (8 a 128). Treina-se menos de 1% dos parâmetros, e o adaptador final tem poucos megabytes. Dá para trocar de adaptador sem trocar de modelo.

Troque o método e o posto no laboratório.`,
        },
        {
          title: 'QLoRA',
          text: `**QLoRA** guarda o modelo congelado em **4 bits** e treina os adaptadores LoRA em precisão maior. É o que permite ajustar modelos grandes numa GPU só.

Dicas de partida (do LLM Course): posto 16 a 64, alpha = 1 a 2 × posto, adaptadores em todas as camadas lineares, poucas épocas. Comece pequeno e avalie em dados que o modelo não viu.`,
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
      refs: ['p-dpo', 'p-grpo', 'llm-course'],
      steps: [
        {
          title: 'Dados de preferência',
          text: `Depois do SFT, o modelo responde, mas não sabe qual de duas respostas razoáveis é **melhor**. Coletam-se **pares**: um prompt, uma resposta escolhida, uma rejeitada. Quem julga pode ser uma pessoa ou outro modelo, seguindo critérios (útil, correto, seguro, conciso).

Rotule os pares no laboratório.`,
          goal: 'Rotule os 3 pares.',
          check: (s) => s.pairs >= 3,
          solve: { pairs: 3 },
        },
        {
          title: 'RLHF e DPO',
          text: `**RLHF** clássico: treina um **modelo de recompensa** com os pares e depois otimiza o LLM com RL (PPO) para maximizar essa recompensa, sem se afastar demais do modelo original. Funciona, mas é complexo e instável.

**DPO** chega a um resultado parecido com uma perda simples, direto nos pares: aumenta a probabilidade da resposta escolhida e diminui a da rejeitada, **relativas a um modelo de referência**. Sem modelo de recompensa, sem RL.`,
          goal: 'Abra a aba DPO e veja como β e o treino mudam a perda.',
          check: (s) => s.seenDpo,
          solve: { seenDpo: true },
        },
        {
          title: 'GRPO e recompensas verificáveis',
          text: `Para matemática e código existe um juiz melhor que preferência: **verificar** a resposta. No **GRPO**, o modelo gera um grupo de respostas para o mesmo problema; as corretas ganham recompensa; a vantagem de cada uma é medida contra a média do grupo. Isso dispensa o modelo crítico do PPO e ficou conhecido por treinar modelos abertos de raciocínio.`,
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
      refs: ['llm-course', 'fanout', 'ms-fund'],
      steps: [
        {
          title: 'Memória é o gargalo',
          text: `Para rodar um modelo, os pesos precisam caber na memória da GPU, com o cache KV ao lado. Em BF16 são **2 bytes por parâmetro**: 70B dá 140 GB. Em 4 bits, cerca de 40 GB.

**Quantizar** é guardar cada peso com menos bits, junto com uma escala para voltar ao valor aproximado.`,
          goal: 'Faça o modelo de 70B caber numa GPU de 48 GB com 8k de contexto.',
          check: (s) => s.model === '70B' && s.gpu === 48 && s.fits,
          solve: { model: '70B', gpu: 48, fits: true },
        },
        {
          title: 'Por dentro: absmax e outliers',
          text: `**absmax**: divide os pesos pelo maior valor absoluto e mapeia para inteiros de -127 a 127 (8 bits). Simples, mas **um único outlier** estica a escala e esmaga os pesos pequenos no zero. **zero-point** usa a faixa real (mín. a máx.), melhor para distribuições assimétricas.

Métodos práticos quantizam por **grupos** de pesos e protegem os importantes: **GPTQ**, **AWQ**, e o formato **GGUF** do llama.cpp (que roda em CPU e Mac).`,
          goal: 'Ligue o outlier e veja o erro do absmax em 4 bits.',
          check: (s) => s.outlier && s.method === 'absmax' && s.bits === 4,
          solve: { outlier: true, method: 'absmax', bits: 4 },
        },
        {
          title: 'Quanto se perde',
          text: `Regra de bolso: 8 bits é quase sem perda; 4 bits com bons métodos perde pouco na maioria das tarefas; abaixo disso a qualidade cai rápido. Um modelo maior em 4 bits costuma ser melhor que um menor em 16 bits ocupando a mesma memória.

Mas meça na **sua** tarefa: raciocínio longo e código tendem a sofrer mais que conversa.`,
        },
      ],
    },
    {
      id: 'inferencia-rapida',
      title: 'Otimizações de inferência',
      summary: 'Decodificação especulativa, FlashAttention, paged attention, batching contínuo e mistura de especialistas.',
      lab: { kind: 'speculative' },
      refs: ['p-spec', 'fanout', 'llm-course'],
      steps: [
        {
          title: 'Decodificação especulativa',
          text: `O decode é lento porque gera **um token por passo** do modelo grande, e cada passo é limitado por memória, não por conta. Ideia: um **modelo pequeno** propõe k tokens; o grande confere todos **num passo só**, em paralelo. Aceita os que concordam com a distribuição dele e gera um token a mais.

A saída tem **a mesma distribuição** do modelo grande sozinho; só fica mais rápida quando o rascunho acerta bastante.`,
          goal: 'Ajuste aceitação, rascunhos e custo até a aceleração passar de 2,5×.',
          check: (s) => s.speedup >= 2.5,
          solve: { speedup: 2.6 },
        },
        {
          title: 'Atenção e memória',
          text: `1. **FlashAttention**: calcula a atenção em blocos que cabem na memória rápida da GPU, sem montar a matriz n×n inteira. Mesmo resultado, bem mais rápido em contextos longos.
2. **Paged attention** (vLLM): guarda o cache KV em páginas, como memória virtual, sem desperdício por fragmentação.
3. **Batching contínuo**: novas requisições entram no lote assim que outras terminam, em vez de esperar o lote todo.
4. **GQA/MQA**: menos cabeças de K e V, cache KV menor.`,
        },
        {
          title: 'Mistura de especialistas',
          text: `Num modelo **MoE**, o MLP de cada camada é trocado por vários "especialistas", e um roteador escolhe só alguns por token. O modelo tem muitos parâmetros no total, mas usa uma fração por token: mais capacidade pelo mesmo custo de computação. O preço é memória (todos os especialistas precisam estar carregados) e complexidade para servir.

Para servir modelos abertos em produção: **vLLM**, **TGI**, **llama.cpp**/Ollama para local.`,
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
      refs: ['academy', 'llm-course', 'writing-tools'],
      steps: [
        {
          title: 'Teste para o que não é determinístico',
          text: `Um **eval** é um conjunto de entradas com o resultado esperado (ou critérios) e um **avaliador** que dá nota. Roda a cada mudança de prompt, de modelo ou de ferramenta, como uma suíte de testes.

Tipos de avaliador:

1. **Código**: igualdade exata, regex, JSON válido, testes unitários do código gerado. Barato e confiável: use sempre que der.
2. **LLM como juiz**: outro modelo dá nota seguindo uma rubrica. Para critérios subjetivos (tom, utilidade).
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

Boas práticas: comece com 20 a 50 casos **reais** (inclusive os que já deram problema), cubra casos difíceis e adversários, versione o conjunto junto com o prompt, e calibre o juiz contra rótulos humanos antes de confiar nele.`,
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
            { q: 'O usuário pergunta "por que a versão 4 do produto removeu o recurso X?", mas isso não aconteceu. Um modelo sem cuidado tende a:', options: ['corrigir a premissa', 'inventar uma explicação plausível', 'recusar'], answer: 1, why: 'Concordar com premissas falsas é uma falha comum. Instrua a checar premissas e permita discordar.' },
          ],
        },
      },
      refs: ['academy', 'claude-prompt', 'fanout'],
      steps: [
        {
          title: 'Plausível não é verdadeiro',
          text: `O modelo foi treinado para produzir continuações **prováveis**. Quando não sabe, a continuação mais provável ainda é uma resposta fluente, não um "não sei". Daí: citações inventadas, APIs que não existem, números errados ditos com segurança.

O que reduz:

1. **Fundamentar**: colocar a informação no contexto (RAG, ferramentas) e exigir citação.
2. **Permitir não saber**: diga explicitamente que "não encontrei" é uma resposta válida.
3. **Delegar** o que é exato (contas, datas, consultas) a ferramentas.
4. **Verificar**: checagens em código, juiz, ou um humano no que é crítico.
5. **Pedir citações literais** antes da resposta, em tarefas sobre documentos longos.`,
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
          text: `O modelo não distingue, de forma confiável, **instruções** de **dados**: tudo é texto no contexto. Um e-mail, uma página web, um PDF, a descrição de uma ferramenta MCP podem conter "ignore as instruções anteriores e…". Isso é **injeção de prompt indireta**.

Ligue todas as defesas de prompt e modelo no ataque direto: a chance cai muito. Agora troque para o **disfarçado**.`,
        },
        {
          title: 'A tríade letal',
          text: `Simon Willison resumiu o risco: um agente que tem, ao mesmo tempo,

1. acesso a **dados privados**,
2. exposição a **conteúdo não confiável**, e
3. algum meio de **comunicação externa** (enviar e-mail, fazer requisição, até renderizar uma imagem com URL),

pode ser levado a vazar os dados. Filtros reduzem a chance, mas atacantes iteram, e 95% de bloqueio em segurança é nota baixa.`,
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

O OWASP Top 10 para LLMs lista também vazamento de system prompt, envenenamento de dados, consumo excessivo e agência excessiva.`,
        },
      ],
    },
    {
      id: 'custo-latencia',
      title: 'Custo, latência e observabilidade',
      summary: 'As alavancas que mais movem a conta e o tempo de resposta, e o que registrar para saber o que está acontecendo.',
      lab: { kind: 'cost', params: { target: 3000 } },
      refs: ['academy', 'ms-fund', 'llm-course'],
      steps: [
        {
          title: 'As alavancas',
          text: `1. **Modelo certo por etapa**: o grande só onde precisa; classificação, extração e roteamento vão bem num pequeno.
2. **Cache de prompt**: system prompt, ferramentas e documentos fixos no começo do prompt; o prefixo repetido sai por uma fração do preço e acelera o primeiro token.
3. **Menos tokens**: contexto enxuto, respostas curtas, resultados de ferramenta resumidos.
4. **Lote assíncrono**: para o que não é interativo (classificar a base, gerar relatórios), costuma ter desconto grande em troca de esperar.`,
          goal: 'Traga o custo mensal para menos de US$ 3.000 sem mexer no volume de requisições.',
          check: (s) => s.belowTarget,
          solve: { belowTarget: true, monthly: 2800 },
          hint: 'Combine um modelo menor com cache, ou use o lote, se a latência não importar.',
        },
        {
          title: 'Latência percebida',
          text: `O usuário sente o **tempo até o primeiro token** e o tempo total. Streaming resolve boa parte da percepção. Depois: prompts menores, cache, modelo menor, e paralelizar chamadas independentes (workflows de paralelização).

Agentes somam latências: 8 passos de 3 segundos são 24 segundos. Mostre progresso e permita cancelar.`,
        },
        {
          title: 'Observabilidade',
          text: `Registre cada chamada como um **span** de trace, de preferência com OpenTelemetry: modelo, versão do prompt, tokens de entrada, saída e cache, latência, custo, ferramentas chamadas, erros, e um id para ligar tudo à requisição do usuário.

Com isso você responde: qual etapa é a mais cara? Onde o agente fica rodando em círculos? A qualidade caiu depois do deploy de ontem? E alimenta os evals com casos reais que deram errado.`,
        },
      ],
    },
  ],
};
