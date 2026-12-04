import type { Module } from './types';

export const M3: Module = {
  id: 'prompts',
  n: 3,
  title: 'Engenharia de prompt',
  tagline: 'Clareza, contexto, exemplos, raciocínio e saídas que o seu código consegue usar.',
  lessons: [
    {
      id: 'anatomia-prompt',
      title: 'Anatomia de um bom prompt',
      summary: 'Papel, contexto, tarefa, exemplo, formato e restrições: o que cada parte muda na resposta.',
      lab: { kind: 'prompt' },
      refs: ['claude-prompt-bp', 'claude-prompt', 'claude-halluc', 'pg'],
      steps: [
        {
          title: 'O colega novo e brilhante',
          text: `O modelo mental da documentação do Claude: "Think of Claude as a brilliant but new employee who lacks context on your norms and workflows. The more precisely you explain what you want, the better the result." Ele não sabe nada do seu projeto, do seu público nem do que você considera um bom resultado; o que não estiver escrito, ele vai supor.

No laboratório o prompt tem só a tarefa: "escreva o resumo do incidente". Veja a saída: genérica, porque falta tudo.`,
        },
        {
          title: 'Contexto e o porquê',
          text: `Ligue **Contexto**. Com os logs e o público, a resposta passa a ter fatos. Explique o **porquê** ("o time de produto não lê logs"): "Providing context or motivation behind your instructions, such as explaining to Claude why such behavior is important, can give Claude more information about your goals and help it deliver more targeted responses."

Use **tags XML** (\`<logs>\`, \`<documento>\`) para separar dados de instruções: "XML tags help Claude parse complex prompts unambiguously, especially when your prompt mixes instructions, context, examples, and variable inputs." Delimitar o conteúdo externo também ajuda contra injeção de prompt, mas não basta (módulo Em produção).`,
        },
        {
          title: 'Formato, exemplo e limites',
          text: `1. **Formato**: diga exatamente a forma da saída. "Três linhas: Impacto, Causa, Ação" é melhor que "seja conciso".
2. **Exemplo**: "Examples are one of the most reliable ways to steer Claude's output format, tone, and structure."
3. **Restrições**: tamanho, o que não fazer e o que fazer quando faltar informação ("diga a confirmar"). Esta última segue a técnica da documentação contra alucinação: "Explicitly give Claude permission to admit uncertainty."
4. **Papel**: "Setting a role in the system prompt focuses Claude's behavior and tone for your use case."`,
          goal: 'Monte o prompt completo (qualidade 100%).',
          check: (s) => s.score === 100,
          solve: { score: 100 },
        },
        {
          title: 'Iterar como engenheiro',
          text: `Trate prompt como código: com versão e com teste. A documentação do Claude manda definir antes "success criteria for your use case" e uma forma de testar contra eles. O ciclo é **escrever → rodar em vários casos → ler as saídas → ajustar**; mudar uma frase e olhar um exemplo só engana. No módulo Em produção isso vira **evals**.

Se esta página estiver aberta num visualizador do Claude, o botão "rodar este prompt" chama o modelo de verdade: compare com e sem cada parte.`,
        },
      ],
    },
    {
      id: 'exemplos',
      title: 'Zero-shot e few-shot',
      summary: 'Exemplos no prompt fixam o formato e o conjunto de rótulos, mas também carregam vieses.',
      lab: { kind: 'fewshot' },
      refs: ['pg-fewshot', 'pg-biases', 'claude-prompt-bp'],
      steps: [
        {
          title: 'Sem exemplos',
          text: `**Zero-shot** é pedir direto: "classifique o sentimento". O Prompt Engineering Guide: "While large-language models demonstrate remarkable zero-shot capabilities, they still fall short on more complex tasks when using the zero-shot setting." E a **forma** da resposta varia (exemplo nosso): "O sentimento é positivo." numa linha, "Parece neutro, pois…" na outra. Para um humano tudo bem; para o código que vai ler a resposta, não.

Olhe a tabela: o sentido até está certo várias vezes, mas nada é aproveitável direto.`,
        },
        {
          title: 'Com exemplos',
          text: `**Few-shot** é mostrar alguns pares de entrada e saída antes da pergunta. O modelo imita o padrão: responde só o rótulo, e só com os rótulos que viu.

Boas práticas da documentação do Claude: exemplos relevantes, estruturados e variados ("Cover edge cases and vary enough that Claude doesn't pick up unintended patterns."). Mantenha o formato idêntico ao que você quer: no guia, até rótulos aleatórios ajudam quando o formato está certo ("the format you use also plays a key role in performance").`,
          goal: 'Escolha exemplos que levem a 100% de saídas aproveitáveis.',
          check: (s) => s.accuracy === 1,
          solve: { accuracy: 1 },
        },
        {
          title: 'Exemplos também ensinam vieses',
          text: `O Prompt Engineering Guide tem uma página sobre vieses de few-shot. Sobre a proporção: "The advice here is to avoid skewing the distribution and instead provide a more balanced number of examples for each label." Sobre a ordem: "The advice is to randomly order exemplars." No laboratório, se todos os exemplos forem de uma classe, os casos ambíguos são puxados para ela.`,
          goal: 'Marque apenas os exemplos positivos e veja o que acontece com os casos neutros.',
          check: (s) => s.onlyLabel === 'positivo',
          solve: { onlyLabel: 'positivo' },
        },
      ],
    },
    {
      id: 'raciocinio',
      title: 'Raciocínio: cadeia de pensamento e autoconsistência',
      summary: 'Dar espaço para o modelo pensar antes de responder melhora problemas de várias etapas. Votar entre várias tentativas melhora mais.',
      lab: { kind: 'consistency' },
      refs: ['p-cot', 'p-selfcons', 'claude-adaptive', 'pg-tot', 'pg-react'],
      steps: [
        {
          title: 'Pensar em tokens',
          text: `O modelo "pensa" gerando tokens: cada token gerado vira contexto para o próximo. Pedir para **raciocinar passo a passo** antes da resposta final (*chain-of-thought*) dá espaço de trabalho. O paper que nomeou a técnica: "generating a chain of thought -- a series of intermediate reasoning steps -- significantly improves the ability of large language models to perform complex reasoning".

Modelos atuais fazem isso nativamente. No Claude, o pensamento é adaptativo: "the model evaluates each request and determines whether to think and how much", e você ajusta o esforço. O orçamento fixo antigo está em desuso: o modo com \`budget_tokens\` "is deprecated", e os modelos mais novos o recusam. Se você pedir o raciocínio no próprio texto, separe-o da resposta com tags (por exemplo, \`<raciocinio>\` e \`<resposta>\`) para o código ler só a parte final.`,
        },
        {
          title: 'Autoconsistência',
          text: `Uma cadeia de raciocínio pode errar. A autoconsistência "first samples a diverse set of reasoning paths instead of only taking the greedy one, and then selects the most consistent answer". A intuição do paper: "a complex reasoning problem typically admits multiple different ways of thinking leading to its unique correct answer". Os erros se espalham entre respostas diferentes; os acertos convergem.

No laboratório, cada cadeia acerta só 45% das vezes. Veja o que a votação faz.`,
          goal: 'Gere 5 ou mais cadeias e veja a votação.',
          check: (s) => s.n >= 5 && s.runs >= 1,
          solve: { n: 5, runs: 1 },
        },
        {
          title: 'Quando vale a pena',
          text: `Raciocínio e votação custam tokens e latência: N cadeias, N vezes o preço (conta simples). Faz sentido quando a tarefa tem **resposta verificável** e o erro é caro; o paper testou em aritmética e senso comum. Para extrair um campo de um formulário, é desperdício.

Variações: **árvore de pensamentos** explora ramos e volta atrás; **ReAct** intercala raciocínio com ações (ferramentas), e é a base dos agentes.`,
        },
      ],
    },
    {
      id: 'saida-estruturada',
      title: 'Saídas estruturadas e encadeamento',
      summary: 'JSON validado por schema faz a saída do modelo virar dado. Encadear chamadas simples vence uma chamada gigante.',
      lab: { kind: 'structured' },
      refs: ['claude-struct', 'effective-agents', 'claude-prompt'],
      steps: [
        {
          title: 'Texto livre não é API',
          text: `Quando o próximo passo é código, a resposta precisa ser **dado**. Peça JSON e descreva o schema (campos, tipos, valores permitidos). Mesmo assim, valide: "Without structured outputs, Claude can generate malformed JSON responses or invalid tool inputs that break your applications", diz a documentação. No laboratório, os erros são um enum errado, um campo inventado e JSON embrulhado em markdown.

Teste os exemplos de saída no laboratório e leia os erros do validador.`,
        },
        {
          title: 'Conserte a saída',
          text: `Muitas APIs oferecem **saídas estruturadas**: no Claude, "Structured outputs guarantee schema-compliant responses through constrained decoding". Use quando existir. Sem isso, o caminho é validar e, se falhar, mandar o erro de volta ao modelo pedindo correção, com um limite de tentativas (prática comum, não uma regra da documentação).

Em C#, \`System.Text.Json\` com um record e validação; em TypeScript, um schema Zod. Nunca \`JSON.parse\` e confiar.`,
          goal: 'Edite a saída até ela passar no schema.',
          check: (s) => s.valid && s.edited,
          solve: { valid: true, edited: true },
          hint: 'categoria precisa ser um dos valores do enum, urgencia um inteiro de 1 a 5, e não pode haver campos extras.',
        },
        {
          title: 'Encadear prompts',
          text: `Quebre tarefas complexas em etapas. Em "Building effective agents": "Prompt chaining decomposes a task into a sequence of steps, where each LLM call processes the output of the previous one." O ganho: "trade off latency for higher accuracy, by making each LLM call an easier task." Exemplo nosso:

\`\`\`
extrair fatos → (validar) → classificar → redigir → revisar
\`\`\`

Entre as etapas, **código** pode checar e barrar: o artigo chama isso de *gate* ("You can add programmatic checks"). Cada etapa fica testável isoladamente. Esse é o primeiro padrão de workflow do módulo Agentes.`,
        },
      ],
    },
    {
      id: 'fluencia',
      title: 'Fluência em IA: os 4Ds',
      summary: 'Delegação, Descrição, Discernimento e Diligência: um vocabulário para trabalhar bem com IA, além da técnica.',
      lab: {
        kind: 'quiz',
        params: {
          title: 'Os 4Ds na prática',
          questions: [
            { q: 'Antes de começar, você decide que a IA vai rascunhar os testes e você vai escrever a lógica de negócio. Qual D é esse?', options: ['Delegação', 'Descrição', 'Discernimento', 'Diligência'], answer: 0, why: 'Delegação é decidir o que fazer você, o que a IA faz e com qual ferramenta.' },
            { q: 'Você reescreve o pedido incluindo público, formato de saída e um exemplo. Qual D?', options: ['Delegação', 'Descrição', 'Discernimento', 'Diligência'], answer: 1, why: 'Descrição é comunicar bem o produto, o processo e o comportamento que você espera.' },
            { q: 'A resposta cita uma API que não existe. Você percebe e pede para verificar na documentação. Qual D?', options: ['Delegação', 'Descrição', 'Discernimento', 'Diligência'], answer: 2, why: 'Discernimento é avaliar criticamente o resultado e o processo da IA.' },
            { q: 'Você avisa no PR que parte do código foi gerada com IA e que revisou cada trecho. Qual D?', options: ['Delegação', 'Descrição', 'Discernimento', 'Diligência'], answer: 3, why: 'Diligência é responsabilidade: transparência e responder pelo que você entrega.' },
            { q: 'Um agente que executa sozinho uma tarefa de ponta a ponta, sob suas regras, é qual modo de interação?', options: ['automação', 'aumento', 'agência'], answer: 2, why: 'Agência: a IA age com autonomia dentro de limites. Aumento é colaborar; automação é executar uma tarefa definida.' },
          ],
        },
      },
      refs: ['ai-fluency', 'academy'],
      steps: [
        {
          title: 'Além do prompt',
          text: `O curso de **AI Fluency** da Anthropic organiza o trabalho com IA em "four interconnected competencies (Delegation, Description, Discernment, and Diligence)". Pelos objetivos do curso:

1. **Delegação**: decidir o que fica com você e o que vai para a IA, a partir de "Problem Awareness, Platform Awareness, and Task Delegation".
2. **Descrição**: comunicar bem por "Product, Process, and Performance Description" (o tema deste módulo).
3. **Discernimento**: avaliar com olhar crítico o que volta e ajustar, no ciclo que o curso chama de "Description-Discernment loop".
4. **Diligência**: "Creation, Transparency, and Deployment Diligence", ou seja, responder pelo trabalho feito com IA.

E "Automation, Augmentation, and Agency as three ways of engaging with AI". Em resumo nosso: na **automação** a IA executa uma tarefa definida, no **aumento** vocês colaboram, na **agência** a IA age com autonomia dentro de limites.`,
          goal: 'Acerte as 5 perguntas.',
          check: (s) => s.total > 0 && s.correct === s.total,
          solve: { correct: 5, total: 5 },
        },
      ],
    },
  ],
};

export const M4: Module = {
  id: 'ferramentas',
  n: 4,
  title: 'Ferramentas',
  tagline: 'Como o modelo pede para executar código, e como desenhar ferramentas que ele usa bem.',
  lessons: [
    {
      id: 'tool-use',
      title: 'O ciclo de tool use',
      summary: 'O modelo não executa nada: ele pede. Sua aplicação executa e devolve o resultado. Veja as mensagens reais.',
      lab: { kind: 'toolloop' },
      refs: ['claude-tools', 'claude-tool-calls', 'claude-parallel', 'owasp'],
      steps: [
        {
          title: 'Quatro mensagens',
          text: `Ferramentas (*function calling*) dão ao modelo acesso a dados atuais e ações: buscar no banco, chamar uma API, rodar código. O fluxo:

1. Você envia a conversa **e as definições** das ferramentas.
2. O modelo responde com um pedido \`tool_use\` (nome + input em JSON) e para. A resposta vem com \`stop_reason\` igual a \`tool_use\` e "one or more \`tool_use\` blocks. Your code runs the operation and sends back a \`tool_result\`."
3. **Seu código** executa.
4. Você devolve um \`tool_result\` e o modelo continua.

Percorra os passos no laboratório: o JSON é o formato da Messages API.`,
          goal: 'Percorra o ciclo até a resposta final.',
          check: (s) => s.maxStep >= 4,
          solve: { maxStep: 4 },
        },
        {
          title: 'Chamadas em paralelo',
          text: `"By default, Claude may call multiple tools in a single response." Você executa todas (pode ser em paralelo, com \`Task.WhenAll\` ou \`Promise.all\`) e devolve **um tool_result por tool_use**, todos numa mesma mensagem do usuário, cada um com o seu \`tool_use_id\` ("The \`id\` of the \`tool_use\` block that this result answers").`,
          goal: 'Veja o cenário de chamadas paralelas até o fim.',
          check: (s) => s.parallel && s.maxStep >= 4,
          solve: { parallel: true, maxStep: 4 },
        },
        {
          title: 'O laço em código',
          text: `Em pseudocódigo C#, o laço inteiro cabe em poucas linhas:

\`\`\`
var messages = new List<Message> { User(pergunta) };
while (true) {
    var resp = await client.Messages.Create(model, tools, messages);
    messages.Add(Assistant(resp.Content));
    if (resp.StopReason != "tool_use") return resp.Text;
    var results = await Task.WhenAll(resp.ToolUses.Select(Executar));
    messages.Add(User(results)); // um tool_result por tool_use
}
\`\`\`

Coloque um **limite de iterações** (prática nossa) e trate erros: uma ferramenta que falha devolve um \`tool_result\` com \`is_error\` ("Set to \`true\` if the tool failed or the call was invalid.") e uma mensagem útil, para o modelo poder corrigir.`,
        },
        {
          title: 'Ferramenta é fronteira de segurança',
          text: `O input vem do modelo, que pode ter sido manipulado por texto que ele leu. O OWASP Top 10 para LLMs lista esse risco como agência excessiva: "An LLM-based system is often granted a degree of agency". Trate o input como entrada de usuário: **valide**, aplique permissões do usuário real, e para ações irreversíveis (pagar, apagar, enviar), peça **aprovação humana**. Veremos isso nos agentes e em segurança.`,
        },
      ],
    },
    {
      id: 'boas-ferramentas',
      title: 'Desenhando boas ferramentas',
      summary: 'O modelo escolhe e usa ferramentas pelo que está escrito nelas. Nome, descrição e schema são prompt.',
      lab: { kind: 'toolschema' },
      refs: ['writing-tools', 'claude-tools', 'academy'],
      steps: [
        {
          title: 'A descrição é um prompt',
          text: `O modelo decide **se** e **como** chamar uma ferramenta lendo nome, descrição e schema. Então escreva como para um colega novo:

1. **Nome** específico e sem ambiguidade (\`buscar_pedido\`, não \`run\`). Com muitas ferramentas, use prefixos: "Namespacing (grouping related tools under common prefixes) can help delineate boundaries between lots of tools".
2. **Descrição** que diga o que faz, **quando usar e quando não usar**, e o que devolve.
3. **Parâmetros** com tipo, descrição, formato e exemplo; **enum** para conjuntos fechados; \`required\` no que é essencial.

O laboratório tem uma definição ruim. Melhore até passar no linter.`,
          goal: 'Chegue a nota 90 ou mais.',
          check: (s) => s.score >= 90,
          solve: { score: 95 },
          hint: 'Renomeie, escreva uma descrição de umas duas frases com "Use quando…", descreva cada parâmetro, use enum no status e marque o id como required.',
        },
        {
          title: 'O que a ferramenta devolve',
          text: `O resultado volta para o contexto, então ele também é prompt:

1. Devolva **o que o modelo precisa** para o próximo passo: "tool implementations should take care to return only high signal information back to agents".
2. Prefira **identificadores legíveis**: "merely resolving arbitrary alphanumeric UUIDs to more semantically meaningful and interpretable language (or even a 0-indexed ID scheme) significantly improves Claude's precision in retrieval tasks by reducing hallucinations."
3. **Pagine e trunque**: "We suggest implementing some combination of pagination, range selection, filtering, and/or truncation with sensible default parameter values for any tool responses that could use up lots of context."
4. Erros **acionáveis**, que "clearly communicate specific and actionable improvements, rather than opaque error codes". Exemplo nosso: "data deve estar no formato AAAA-MM-DD", não "400 Bad Request".`,
        },
        {
          title: 'Menos e melhores',
          text: `"More tools don't always lead to better outcomes." O erro comum, segundo a Anthropic, são "tools that merely wrap existing software functionality or API endpoints", e "Too many tools or overlapping tools can also distract agents from pursuing efficient strategies." Prefira ferramentas que resolvem **uma tarefa inteira**: "Instead of implementing a list_users, list_events, and create_event tools, consider implementing a schedule_event tool which finds availability and schedules an event."

E **avalie**: rode tarefas realistas, leia as trilhas do agente e veja onde ele erra. O artigo dá a pista: "lots of tool errors for invalid parameters might suggest tools could use clearer descriptions or better examples".`,
        },
      ],
    },
  ],
};
