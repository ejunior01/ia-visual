# IA Visual

Curso interativo em português sobre LLMs, engenharia de prompt, ferramentas, RAG, agentes, MCP, Agent Skills, harness e Claude Code, com quatro roadmaps do roadmap.sh (AI Engineer, Claude Code, Prompt Engineering e AI Agents) mapeados item por item. Cada aula alterna texto curto com um laboratório que roda no navegador: tokenizador BPE, mapa de atenção, busca híbrida com reranking, busca vetorial aproximada num grafo, custo de imagens em tokens, um agente ReAct, um servidor MCP simulado, um validador de `SKILL.md`, simuladores de harness, permissões e hooks do Claude Code, um terminal de comandos do Claude Code, um simulador de cache de prompt, um pipeline de `IChatClient` em C#, calculadoras de LoRA e quantização, evals e mais.

- 14 módulos, 60 aulas, 45 laboratórios e 99 desafios que o curso detecta sozinho
- Aulas no formato aprofundado (por enquanto o M02): figuras interativas no meio do texto, notas "na fonte", "conta nossa" e "erro comum", tabelas e seções recolhíveis "mais fundo"
- Página **Roteiro**: cada tópico dos roadmaps [AI Engineer](https://roadmap.sh/ai-engineer), [Claude Code](https://roadmap.sh/claude-code), [Prompt Engineering](https://roadmap.sh/prompt-engineering) e [AI Agents](https://roadmap.sh/ai-agents) com as aulas que o cobrem, o que só é citado e o que fica fora do curso
- Glossário com 101 termos, cada um ligado à aula onde aparece
- Busca com `Ctrl+K`, progresso salvo no navegador, com exportar e importar
- Sons opcionais e uma chuva de código no fundo que pode ser desligada (respeita `prefers-reduced-motion`)
- Funciona offline em modo simulado. Aberto num visualizador do Claude, quatro laboratórios chamam o modelo de verdade: prompt, agente, busca híbrida (o Claude responde só com os trechos recuperados) e evals (o Claude como juiz, com os vereditos lidos por código).

## Módulos

| | Módulo | Aulas |
|---|---|---|
| M01 | Fundamentos de LLMs | O que faz um engenheiro de IA · O que é um LLM · Tokens e tokenização · Amostragem: temperatura, top-k e top-p · Janela de contexto e custo · Como um LLM é treinado |
| M02 | Por dentro do Transformer | Embeddings: significado como geometria · Posição: como o modelo sabe a ordem · Atenção, passo a passo · O bloco do transformer, peça por peça · Mistura de especialistas (MoE) · Inferência: prefill, decode e cache KV |
| M03 | Modelos na prática | Escolhendo um modelo · Modelos abertos: Hugging Face e Ollama · IA multimodal: imagem e áudio |
| M04 | Engenharia de prompt | Anatomia de um bom prompt · Zero-shot e few-shot · Raciocínio: cadeia de pensamento e autoconsistência · Saídas estruturadas e encadeamento · Fluência em IA: os 4Ds |
| M05 | Ferramentas | O ciclo de tool use · Desenhando boas ferramentas |
| M06 | RAG: conhecimento sob demanda | O que é RAG · Chunking · Busca híbrida, reranking e avaliação · Bancos vetoriais e busca aproximada |
| M07 | Agentes | O laço do agente · Workflows ou agentes? · Engenharia de contexto · Multiagentes e A2A · Humano no controle e middleware |
| M08 | Model Context Protocol | Por que MCP e como é a arquitetura · Ferramentas, recursos e prompts · O protocolo sem estado e a entrada do usuário |
| M09 | Agent Skills | Skills e a divulgação progressiva · Escrevendo um SKILL.md |
| M10 | Harness | O que é um harness · Harness para tarefas longas |
| M11 | Claude Code | Claude Code no terminal: sessões, atalhos e comandos · Claude Code: CLAUDE.md e configurações · Permissões: allow, ask e deny · Hooks: regras sem exceção · Modelos, esforço, contexto e custo · Estendendo o Claude Code: MCP, plugins e estilos · Subagentes, skills e claude -p · Escalar com segurança: paralelismo e boas práticas |
| M12 | Treinar, adaptar e acelerar | Fine-tuning com LoRA e QLoRA · Alinhamento: RLHF, DPO e GRPO · Quantização · Otimizações de inferência |
| M13 | Em produção | Evals · Alucinação e limites · Segurança: injeção de prompt e a tríade letal · Ética, moderação e boas práticas de segurança · Custo, latência e observabilidade |
| M14 | Trilha .NET | Microsoft.Extensions.AI: IChatClient e o pipeline · Agentes com o Microsoft Agent Framework · RAG em .NET: embeddings e VectorData · Um servidor MCP em C# · Projeto final: um agente de suporte em .NET |

## Rodando

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

```bash
npm run e2e
```

Stack: React 19, TypeScript estrito, Vite 7 e Vitest. Não há backend: a lógica dos laboratórios fica em `src/ai` (funções puras, testadas), as aulas em `src/course` e os componentes dos laboratórios em `src/labs`. Os testes verificam a lógica e também o currículo: cada desafio precisa ser falso no estado vazio, verdadeiro com a solução e alcançável no laboratório. Os laboratórios carregam sob demanda (`React.lazy`), um arquivo por grupo; as figuras interativas que aparecem no texto das aulas (`src/figures`, bloco ```` ```fig ```` no markdown) também. O formato do texto está documentado em `src/components/Rich.tsx`. Um teste de profundidade exige, nos módulos já aprofundados, pelo menos 1000 palavras por aula, uma figura ou desafio e notas de fonte ou conta.

Os testes ponta a ponta (`e2e/`, Playwright, contra o build de produção) abrem cada passo de cada aula no desktop e num celular emulado: sem erro no console, sem markdown cru e sem rolagem horizontal. Também resolvem desafios pela interface: todos os quizzes e os laboratórios de terminal, cache, extensões, busca vetorial, tokens de imagem, quantização, posição (senoidal e RoPE) e mistura de especialistas, além de figuras do M02. Rode `npm run build` antes; `npm run e2e` sobe o preview sozinho.

## Publicação

O workflow em `.github/workflows/pages.yml` roda os testes, faz o build, roda os testes ponta a ponta e publica no GitHub Pages a cada push na `main`. No repositório, ative **Settings → Pages → Source: GitHub Actions**. Em repositório privado, o GitHub Pages exige um plano pago; num plano gratuito, torne o repositório público.

## Fontes e créditos

Os textos das aulas, os exemplos e os laboratórios são originais. O currículo foi estruturado a partir destas fontes, que valem a leitura completa:

- [Anthropic Academy](https://academy.claude.com/courses)
- [Model Context Protocol: introdução](https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro)
- [Agent Skills](https://agentskills.io/home)
- [Microsoft Agent Framework: LLM Fundamentals](https://learn.microsoft.com/en-us/agent-framework/journey/llm-fundamentals)
- [LLM Course (Maxime Labonne)](https://github.com/mlabonne/llm-course)
- [Prompt Engineering Guide (em português)](https://www.promptingguide.ai/pt)
- [fanout.sh: AI Engineering](https://fanout.sh/ai-engineering/overview)

O módulo de harness e Claude Code segue o artigo [Effective harnesses for long-running agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents), o artigo [Building agents with the Claude Agent SDK](https://claude.com/resources/articles/building-agents-with-the-claude-agent-sdk) e a [documentação do Claude Code](https://code.claude.com/docs/en/overview) (memória, settings, permissões, hooks, subagentes, skills e modo headless). Trechos citados aparecem entre aspas, em inglês, como no original; exemplos adaptados para .NET estão marcados como nossos.

O módulo Modelos na prática, as aulas de bancos vetoriais e de ética e os passos sobre usos de embeddings, RAG vs. fine-tuning, penalidades de repetição e tipos de avaliador vêm do [roadmap AI Engineer do roadmap.sh](https://roadmap.sh/ai-engineer) ([PDF](https://roadmap.sh/pdfs/roadmaps/ai-engineer.pdf)) e das fontes primárias dos seus tópicos: documentação do Claude (modelos e visão), Ollama, Hugging Face (Hub, InferenceClient, Transformers.js), pgvector, Faiss, os papers do HNSW, do Whisper e do DDPM, as páginas de boas práticas de segurança e de moderação da OpenAI, o artigo *The Rise of the AI Engineer* (Latent Space) e *Demystifying evals for AI agents* (Anthropic).

As aulas novas do módulo Harness e Claude Code seguem o [roadmap Claude Code do roadmap.sh](https://roadmap.sh/claude-code) ([PDF](https://roadmap.sh/pdfs/roadmaps/claude-code.pdf)) e foram escritas a partir da documentação oficial: CLI, modo interativo, comandos, checkpoints, modos de permissão, configuração de modelo, custos, cache de prompt, *Extend Claude Code*, MCP, plugins, output styles, status line, worktrees, agent teams e segurança.

O M02 foi reescrito em dezembro de 2026 a partir dos papers originais: *Attention Is All You Need*, RoFormer (RoPE), o estudo sobre Pre-LN, RMSNorm, GELU, *GLU Variants*, LLaMA, Mistral 7B, Mixtral, o MoE de 2017, Switch Transformers, MQA, GQA, FlashAttention, vLLM (PagedAttention) e o paper sobre modelos sem codificação de posição, além da aula do 3Blue1Brown e do Illustrated Transformer. As contas de parâmetros e de cache KV usam as tabelas de arquitetura desses papers e batem com os números publicados (Mistral 7B ≈ 7,2 B; Mixtral 47 B no total e 13 B ativos; OPT-13B ≈ 800 KB de cache por token).

Cada aula mostra as suas fontes, e os testes exigem que toda aula cite ao menos uma. A página **Recursos** do app lista as 159 fontes: documentação, guias, artigos e papers.

### Citações conferidas

Toda afirmação técnica das aulas vem de uma fonte. Trechos citados ficam entre aspas, em inglês, como no original; simplificações, contas e exemplos nossos estão marcados como tais. Em dezembro de 2026 os módulos originais (M01 a M09, M12 e M13) foram auditados contra as fontes: números sem fonte saíram ou ganharam uma, e o que estava desatualizado foi corrigido (por exemplo, os modelos Claude 5.5 não aceitam mais `temperature`, `top_p` e `top_k`, e o orçamento fixo de pensamento deu lugar ao pensamento adaptativo).

O script `scripts/check-quotes.ts` extrai cada citação em inglês das aulas, baixa as páginas listadas nas fontes daquela aula (a versão `.md` das docs do Claude e do Claude Code, o texto completo dos papers do arXiv) e falha se algum trecho não estiver mais lá:

```bash
npm run check:quotes
```

O workflow `.github/workflows/quotes.yml` roda essa checagem toda segunda-feira e a cada push que muda as aulas, separado do deploy: quando uma fonte muda, a falha aponta a aula a revisar sem travar a publicação.

A **Trilha .NET** foi escrita a partir da documentação da Microsoft ([Microsoft.Extensions.AI](https://learn.microsoft.com/en-us/dotnet/ai/microsoft-extensions-ai), [Agent Framework](https://learn.microsoft.com/en-us/agent-framework/overview/), [VectorData](https://learn.microsoft.com/en-us/dotnet/ai/vector-stores/overview)), do código-fonte de [dotnet/extensions](https://github.com/dotnet/extensions) (ordem do `ChatClientBuilder`, laço do `FunctionInvokingChatClient`, chave do cache), do [SDK de C# da Anthropic](https://platform.claude.com/docs/en/api/sdks/csharp) e do [SDK de MCP para C#](https://github.com/modelcontextprotocol/csharp-sdk). Pacotes do Agent Framework ainda saem como `--prerelease`.

O visual é inspirado na estética de terminais e chuva de código da ficção científica dos anos 1990. Não usa nomes, personagens, falas nem marcas de nenhuma obra.
