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
      refs: ['claude-prompt', 'pg', 'academy'],
      steps: [
        {
          title: 'O colega novo e brilhante',
          text: `Um bom modelo mental: o LLM é um colega muito capaz que **acabou de chegar** e não sabe nada do seu projeto, do seu público nem do que você considera um bom resultado. Tudo o que não estiver escrito, ele vai chutar.

No laboratório o prompt tem só a tarefa: "escreva o resumo do incidente". Veja a saída: genérica, porque falta tudo.`,
        },
        {
          title: 'Contexto e o porquê',
          text: `Ligue **Contexto**. Com os logs e o público, a resposta passa a ter fatos. Explicar o **porquê** ("o time de produto não lê logs") ajuda mais que uma regra solta, porque o modelo generaliza a intenção.

Use **tags XML** (\`<logs>\`, \`<documento>\`) para separar dados de instruções. Fica claro onde começa e termina cada coisa, e é a base contra injeção de prompt (módulo Em produção).`,
        },
        {
          title: 'Formato, exemplo e limites',
          text: `1. **Formato**: diga exatamente a forma da saída. "Três linhas: Impacto, Causa, Ação" é melhor que "seja conciso".
2. **Exemplo**: um exemplo mostra tom e estrutura melhor que um parágrafo de descrição.
3. **Restrições**: tamanho, o que não fazer e o que fazer quando faltar informação ("diga a confirmar"). Esta última reduz alucinação.
4. **Papel** no system prompt ajusta vocabulário e nível técnico.`,
          goal: 'Monte o prompt completo (qualidade 100%).',
          check: (s) => s.score === 100,
          solve: { score: 100 },
        },
        {
          title: 'Iterar como engenheiro',
          text: `Prompt é código: tem versão, tem teste. O ciclo é **escrever → rodar em vários casos → ler as saídas → ajustar**. Mudar uma frase e olhar um exemplo só engana; no módulo Em produção transformamos isso em **evals**.

Se esta página estiver aberta num visualizador do Claude, o botão "rodar este prompt" chama o modelo de verdade: compare com e sem cada parte.`,
        },
      ],
    },
    {
      id: 'exemplos',
      title: 'Zero-shot e few-shot',
      summary: 'Exemplos no prompt fixam o formato e o conjunto de rótulos, mas também carregam vieses.',
      lab: { kind: 'fewshot' },
      refs: ['pg', 'claude-prompt'],
      steps: [
        {
          title: 'Sem exemplos',
          text: `**Zero-shot** é pedir direto: "classifique o sentimento". Modelos grandes acertam muito assim, mas a **forma** da resposta varia: "O sentimento é positivo." numa linha, "Parece neutro, pois…" na outra. Para um humano tudo bem; para o código que vai ler a resposta, não.

Olhe a tabela: o sentido até está certo várias vezes, mas nada é aproveitável direto.`,
        },
        {
          title: 'Com exemplos',
          text: `**Few-shot** é mostrar alguns pares de entrada e saída antes da pergunta. O modelo imita o padrão: responde só o rótulo, e só com os rótulos que viu.

Boas práticas: exemplos **variados**, cobrindo os casos difíceis; **todas as classes** representadas; formato idêntico ao que você quer.`,
          goal: 'Escolha exemplos que levem a 100% de saídas aproveitáveis.',
          check: (s) => s.accuracy === 1,
          solve: { accuracy: 1 },
        },
        {
          title: 'Exemplos também ensinam vieses',
          text: `Se todos os exemplos forem de uma classe, o modelo tende a puxar os casos ambíguos para ela. A ordem e a proporção dos exemplos influenciam o resultado.`,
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
      refs: ['p-cot', 'pg', 'fanout'],
      steps: [
        {
          title: 'Pensar em tokens',
          text: `O modelo "pensa" gerando tokens: cada token gerado vira contexto para o próximo. Pedir a resposta de imediato força o cálculo inteiro num passo só. Pedir para **raciocinar passo a passo** antes da resposta final (*chain-of-thought*) dá espaço de trabalho, e melhora contas, lógica e planejamento.

Modelos atuais com **raciocínio estendido** fazem isso nativamente, com um orçamento de tokens de pensamento que você controla. Separe o raciocínio da resposta (por exemplo, \`<raciocinio>\` e \`<resposta>\`) para o código ler só a parte final.`,
        },
        {
          title: 'Autoconsistência',
          text: `Uma cadeia de raciocínio pode errar. Gere **várias** (com temperatura acima de 0) e fique com a resposta mais votada. Os erros tendem a se espalhar entre respostas diferentes; os acertos convergem.

No laboratório, cada cadeia acerta só 45% das vezes. Veja o que a votação faz.`,
          goal: 'Gere 5 ou mais cadeias e veja a votação.',
          check: (s) => s.n >= 5 && s.runs >= 1,
          solve: { n: 5, runs: 1 },
        },
        {
          title: 'Quando vale a pena',
          text: `Raciocínio e votação custam tokens e latência: N cadeias, N vezes o preço. Use quando a tarefa tem **resposta verificável** e o erro é caro. Para extrair um campo de um formulário, é desperdício.

Variações: **árvore de pensamentos** explora ramos e volta atrás; **ReAct** intercala raciocínio com ações (ferramentas), e é a base dos agentes.`,
        },
      ],
    },
    {
      id: 'saida-estruturada',
      title: 'Saídas estruturadas e encadeamento',
      summary: 'JSON validado por schema faz a saída do modelo virar dado. Encadear chamadas simples vence uma chamada gigante.',
      lab: { kind: 'structured' },
      refs: ['claude-prompt', 'llm-course', 'effective-agents'],
      steps: [
        {
          title: 'Texto livre não é API',
          text: `Quando o próximo passo é código, a resposta precisa ser **dado**. Peça JSON e descreva o schema (campos, tipos, valores permitidos). Mesmo assim, valide: o modelo pode errar o enum, inventar um campo ou embrulhar o JSON em markdown.

Teste os exemplos de saída no laboratório e leia os erros do validador.`,
        },
        {
          title: 'Conserte a saída',
          text: `Muitas APIs oferecem **saídas estruturadas** que forçam o JSON a seguir o schema, e esse deve ser o seu padrão quando existir. Sem isso, o padrão é: validar e, se falhar, mandar o erro de volta ao modelo pedindo correção (uma ou duas tentativas).

Em C#, \`System.Text.Json\` com um record e validação; em TypeScript, um schema Zod. Nunca \`JSON.parse\` e confiar.`,
          goal: 'Edite a saída até ela passar no schema.',
          check: (s) => s.valid && s.edited,
          solve: { valid: true, edited: true },
          hint: 'categoria precisa ser um dos valores do enum, urgencia um inteiro de 1 a 5, e não pode haver campos extras.',
        },
        {
          title: 'Encadear prompts',
          text: `Uma tarefa complexa num prompt só costuma sair mediana. Quebre em etapas, cada uma com um prompt focado e uma saída estruturada que alimenta a próxima:

\`\`\`
extrair fatos → (validar) → classificar → redigir → revisar
\`\`\`

Entre as etapas, **código** pode checar e barrar (um *gate*). Cada etapa fica testável isoladamente. Esse é o primeiro padrão de workflow do módulo Agentes.`,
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
      refs: ['academy'],
      steps: [
        {
          title: 'Além do prompt',
          text: `O curso de **AI Fluency** da Anthropic Academy organiza o trabalho com IA em quatro competências:

1. **Delegação**: entender o problema e as ferramentas, e decidir o que fica com você e o que vai para a IA.
2. **Descrição**: descrever bem o produto, o processo e o comportamento esperado (o tema deste módulo).
3. **Discernimento**: avaliar o que volta, com olhar crítico, e ajustar a descrição num ciclo.
4. **Diligência**: responsabilidade sobre o que se cria, se publica e se declara.

E três modos de interação: **automação** (a IA executa uma tarefa definida), **aumento** (vocês colaboram) e **agência** (a IA age com autonomia dentro de limites).`,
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
      refs: ['claude-tools', 'academy', 'ms-journey'],
      steps: [
        {
          title: 'Quatro mensagens',
          text: `Ferramentas (*function calling*) dão ao modelo acesso a dados atuais e ações: buscar no banco, chamar uma API, rodar código. O fluxo:

1. Você envia a conversa **e as definições** das ferramentas.
2. O modelo responde com um pedido \`tool_use\` (nome + input em JSON) e para.
3. **Seu código** executa.
4. Você devolve um \`tool_result\` e o modelo continua.

Percorra os passos no laboratório: o JSON é o formato da Messages API.`,
          goal: 'Percorra o ciclo até a resposta final.',
          check: (s) => s.maxStep >= 4,
          solve: { maxStep: 4 },
        },
        {
          title: 'Chamadas em paralelo',
          text: `Quando as chamadas são independentes, o modelo pode pedir várias numa resposta só. Você executa todas (pode ser em paralelo, com \`Task.WhenAll\` ou \`Promise.all\`) e devolve **um tool_result por tool_use**, cada um com o seu \`tool_use_id\`.`,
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

Coloque um **limite de iterações** e trate erros: uma ferramenta que falha devolve um \`tool_result\` com \`is_error\` e uma mensagem útil, para o modelo poder corrigir.`,
        },
        {
          title: 'Ferramenta é fronteira de segurança',
          text: `O input vem do modelo, que pode ter sido manipulado por texto que ele leu. Trate como entrada de usuário: **valide**, aplique permissões do usuário real, e para ações irreversíveis (pagar, apagar, enviar), peça **aprovação humana**. Veremos isso nos agentes e em segurança.`,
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

1. **Nome** específico e sem ambiguidade (\`buscar_pedido\`, não \`run\`). Com muitas ferramentas, use prefixos (\`crm_buscar_cliente\`).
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

1. Devolva **o que o modelo precisa** para o próximo passo, não o JSON cru de 5 mil linhas da API interna.
2. Prefira **identificadores legíveis** (nomes, títulos) a UUIDs soltos.
3. **Pagine e trunque** resultados grandes, avisando que há mais.
4. Erros **acionáveis**: "data deve estar no formato AAAA-MM-DD", não "400 Bad Request".`,
        },
        {
          title: 'Menos e melhores',
          text: `Não embrulhe cada endpoint da sua API numa ferramenta. Dezenas de ferramentas parecidas confundem o modelo e gastam contexto. Prefira ferramentas que resolvem **uma tarefa inteira** (\`agendar_reuniao\` em vez de \`listar_agenda\` + \`criar_evento\`).

E **avalie**: rode tarefas realistas, leia as trilhas do agente e veja onde ele erra a ferramenta ou os parâmetros. Ferramentas melhoram com iteração, como prompts.`,
        },
      ],
    },
  ],
};
