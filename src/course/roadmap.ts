/**
 * Roadmaps do roadmap.sh. Primeiro o AI Engineer, na ordem do PDF (https://roadmap.sh/pdfs/roadmaps/ai-engineer.pdf),
 * com as aulas deste curso que cobrem cada item. Os rótulos são os do PDF, em inglês.
 *
 * - `lessons` vazio: o curso não cobre o item.
 * - `partial`: o curso só cita o item, sem aprofundar.
 *
 * A última seção reúne tópicos que estão no repositório do roadmap
 * (kamranahmedse/developer-roadmap, pasta roadmaps/ai-engineer/content), que alimenta a versão online, e não no PDF.
 */
export interface RoadmapItem {
  t: string;
  lessons: string[];
  partial?: boolean;
  note?: string;
}

export interface RoadmapSection {
  id: string;
  t: string;
  items: RoadmapItem[];
  online?: boolean;
}

export const AI_ENGINEER: RoadmapSection[] = [
  {
    id: 'intro',
    t: 'Introduction',
    items: [
      { t: 'What is an AI Engineer?', lessons: ['engenheiro-de-ia'] },
      { t: 'AI Engineer vs ML Engineer', lessons: ['engenheiro-de-ia'] },
      { t: 'Roles and Responsibilities', lessons: ['engenheiro-de-ia'], partial: true },
      { t: 'Impact on Product Development', lessons: [] },
    ],
  },
  {
    id: 'termos',
    t: 'Common Terminology',
    items: [
      { t: 'LLMs', lessons: ['o-que-e-llm'] },
      { t: 'Inference', lessons: ['inferencia', 'inferencia-rapida'] },
      { t: 'Training', lessons: ['treino'] },
      { t: 'Embeddings', lessons: ['embeddings'] },
      { t: 'Vector Databases', lessons: ['bancos-vetoriais'] },
      { t: 'AI Agents', lessons: ['loop-agente'] },
      { t: 'RAG', lessons: ['o-que-e-rag'] },
      { t: 'Prompt Engineering', lessons: ['anatomia-prompt'] },
      { t: 'AI vs AGI', lessons: ['engenheiro-de-ia'] },
    ],
  },
  {
    id: 'pretreinados',
    t: 'Pre-trained Models',
    items: [
      { t: 'Using Pre-trained Models', lessons: ['escolher-modelo'] },
      { t: 'Benefits of Pre-trained Models', lessons: ['escolher-modelo'] },
      { t: 'Limitations and Considerations', lessons: ['escolher-modelo', 'alucinacao'] },
      {
        t: "Popular AI Models (OpenAI, Anthropic's Claude, Google's Gemini, Azure AI, AWS Sagemaker, Hugging Face, Mistral AI, Cohere, Replicate)",
        lessons: ['escolher-modelo', 'modelos-abertos'],
        partial: true,
        note: 'O curso usa a documentação do Claude nos exemplos e o Hugging Face na aula de modelos abertos; os demais fornecedores não são tratados um a um.',
      },
    ],
  },
  {
    id: 'openai',
    t: 'OpenAI Models / Open AI Platform',
    items: [
      { t: 'Capabilities / Context Length', lessons: ['contexto', 'escolher-modelo'] },
      { t: 'Cut-off Dates / Knowledge', lessons: ['escolher-modelo'] },
      { t: 'Chat Completions API', lessons: ['tool-use'], partial: true, note: 'O curso mostra a Messages API do Claude, que tem a mesma ideia de lista de mensagens.' },
      { t: 'Writing Prompts', lessons: ['anatomia-prompt', 'exemplos'] },
      { t: 'Maximum Tokens', lessons: ['contexto'] },
      { t: 'Token Counting', lessons: ['tokens'] },
      { t: 'Pricing Considerations', lessons: ['contexto', 'custo-latencia'] },
      { t: 'Managing Tokens', lessons: ['contexto', 'custo-latencia'] },
      { t: 'Open AI Playground', lessons: [] },
      { t: 'Fine-tuning', lessons: ['fine-tuning'] },
    ],
  },
  {
    id: 'seguranca',
    t: 'AI Safety and Ethics',
    items: [
      { t: 'Prompt Injection Attacks', lessons: ['seguranca'] },
      { t: 'Security and Privacy Concerns', lessons: ['seguranca', 'humano-no-loop'] },
      { t: 'Bias and Fairness', lessons: ['seguranca-etica'] },
      { t: 'Understanding AI Safety Issues', lessons: ['seguranca-etica', 'seguranca'] },
      { t: 'OpenAI Moderation API', lessons: ['seguranca-etica'] },
      { t: 'Adding end-user IDs in prompts', lessons: ['seguranca-etica'] },
      { t: 'Conducting adversarial testing', lessons: ['seguranca-etica', 'seguranca'] },
      { t: 'Robust prompt engineering', lessons: ['seguranca-etica', 'anatomia-prompt'] },
      { t: 'Know your Customers / Usecases', lessons: ['seguranca-etica'] },
      { t: 'Constraining outputs and inputs', lessons: ['seguranca-etica', 'saida-estruturada'] },
      { t: 'Safety Best Practices', lessons: ['seguranca-etica'] },
    ],
  },
  {
    id: 'aberto',
    t: 'OpenSource AI',
    items: [
      { t: 'Open vs Closed Source Models', lessons: ['escolher-modelo'] },
      { t: 'Popular Open Source Models', lessons: [] },
      { t: 'Finding Open Source Models', lessons: ['modelos-abertos'] },
      { t: 'Hugging Face', lessons: ['modelos-abertos'] },
      { t: 'Hugging Face Tasks', lessons: ['modelos-abertos'] },
      { t: 'Hugging Face Hub', lessons: ['modelos-abertos'] },
      { t: 'Using Open Source Models', lessons: ['modelos-abertos'] },
      { t: 'Inference SDK', lessons: ['modelos-abertos'] },
      { t: 'Transformers.js', lessons: ['modelos-abertos'] },
      { t: 'Ollama', lessons: ['modelos-abertos'] },
      { t: 'Ollama Models', lessons: ['modelos-abertos'], partial: true },
      { t: 'Ollama SDK', lessons: [], note: 'A aula usa a API HTTP do Ollama, não o SDK.' },
    ],
  },
  {
    id: 'embeddings',
    t: 'Embeddings',
    items: [
      { t: 'What are Embeddings', lessons: ['embeddings'] },
      { t: 'Use Cases for Embeddings: Semantic Search', lessons: ['embeddings', 'busca-hibrida'] },
      { t: 'Use Cases for Embeddings: Data Classification', lessons: ['embeddings'] },
      { t: 'Use Cases for Embeddings: Recommendation Systems', lessons: ['embeddings'] },
      { t: 'Use Cases for Embeddings: Anomaly Detection', lessons: ['embeddings'] },
      { t: 'Open AI Embedding Models / Embeddings API / Pricing', lessons: [] },
      { t: 'Open-Source Embeddings: Sentence Transformers, Models on Hugging Face', lessons: [] },
    ],
  },
  {
    id: 'vetoriais',
    t: 'Vector Databases',
    items: [
      { t: 'Purpose and Functionality', lessons: ['bancos-vetoriais'] },
      { t: 'Popular Vector DBs (Chroma, Pinecone, Weaviate, FAISS, LanceDB, Qdrant, Supabase, MongoDB Atlas)', lessons: ['bancos-vetoriais'], partial: true, note: 'A aula mostra pgvector e Faiss e lista os demais.' },
      { t: 'Indexing Embeddings', lessons: ['bancos-vetoriais'] },
      { t: 'Performing Similarity Search', lessons: ['bancos-vetoriais', 'busca-hibrida'] },
    ],
  },
  {
    id: 'rag',
    t: 'RAG & Implementation',
    items: [
      { t: 'RAG Usecases', lessons: ['o-que-e-rag'] },
      { t: 'RAG vs Fine-tuning', lessons: ['o-que-e-rag'] },
      { t: 'Chunking', lessons: ['chunking'] },
      { t: 'Embedding', lessons: ['embeddings', 'o-que-e-rag'] },
      { t: 'Vector Database', lessons: ['bancos-vetoriais'] },
      { t: 'Retrieval Process', lessons: ['busca-hibrida'] },
      { t: 'Generation', lessons: ['o-que-e-rag'] },
      { t: 'Using SDKs Directly', lessons: ['bancos-vetoriais'] },
      { t: 'Langchain', lessons: ['bancos-vetoriais'], partial: true },
      { t: 'Llama Index', lessons: ['bancos-vetoriais'], partial: true },
      { t: 'RAG Alternative: Open AI Assistant API', lessons: [] },
    ],
  },
  {
    id: 'agentes',
    t: 'AI Agents',
    items: [
      { t: 'Agents Usecases', lessons: ['loop-agente', 'workflows'] },
      { t: 'ReAct Prompting', lessons: ['loop-agente'] },
      { t: 'Manual Implementation', lessons: ['loop-agente'] },
      { t: 'OpenAI Functions / Tools', lessons: ['tool-use', 'boas-ferramentas'] },
      { t: 'OpenAI Assistant API', lessons: [] },
    ],
  },
  {
    id: 'multimodal',
    t: 'Multimodal AI',
    items: [
      { t: 'Multimodal AI Usecases', lessons: ['multimodal'] },
      { t: 'Image Understanding', lessons: ['multimodal'] },
      { t: 'Image Generation', lessons: ['multimodal'] },
      { t: 'Video Understanding', lessons: ['multimodal'], partial: true },
      { t: 'Audio Processing', lessons: ['multimodal'] },
      { t: 'Text-to-Speech', lessons: ['multimodal'], partial: true },
      { t: 'Speech-to-Text', lessons: ['multimodal'] },
      { t: 'OpenAI Vision API', lessons: ['multimodal'], partial: true, note: 'A aula usa a documentação de visão do Claude.' },
      { t: 'DALL-E API', lessons: [] },
      { t: 'Whisper API', lessons: ['multimodal'], partial: true, note: 'A aula cobre o modelo Whisper (paper e código), não a API.' },
      { t: 'Hugging Face Models', lessons: ['modelos-abertos'] },
      { t: 'LangChain / LlamaIndex for Multimodal Apps', lessons: [] },
    ],
  },
  {
    id: 'ferramentas',
    t: 'Development Tools',
    items: [
      { t: 'AI Code Editors', lessons: ['claude-code-memoria', 'claude-code-automacao'], partial: true, note: 'O curso trata o Claude Code; editores como Cursor e Windsurf não.' },
      { t: 'Code Completion Tools', lessons: [] },
    ],
  },
  {
    id: 'online',
    t: 'Na versão online do roadmap, fora do PDF',
    online: true,
    items: [
      { t: 'Model Context Protocol (MCP)', lessons: ['mcp-arquitetura', 'mcp-primitivos', 'mcp-protocolo'] },
      { t: 'Context Engineering', lessons: ['contexto-agentes'] },
      { t: 'Harness Engineering', lessons: ['o-que-e-harness', 'harness-longo'] },
      { t: 'Claude Code', lessons: ['claude-code-memoria', 'claude-code-permissoes', 'claude-code-hooks', 'claude-code-automacao'] },
      { t: 'Claude Agent SDK', lessons: ['o-que-e-harness'] },
      { t: 'Multi-agents', lessons: ['multiagentes'] },
      { t: 'Sampling Parameters (temperature, top-k, top-p)', lessons: ['amostragem'] },
      { t: 'Repetition Penalties', lessons: ['amostragem'] },
      { t: 'Structured Output', lessons: ['saida-estruturada'] },
      { t: 'Few-shot / Zero-shot / CoT', lessons: ['exemplos', 'raciocinio'] },
      { t: 'Prompt Caching', lessons: ['custo-latencia'] },
      { t: 'OpenAI-compatible APIs', lessons: ['escolher-modelo', 'modelos-abertos'], partial: true },
      { t: 'Self-hosted Models / LM Studio', lessons: ['modelos-abertos'] },
      { t: 'Inference Engineering', lessons: ['inferencia-rapida', 'quantizacao'] },
      { t: 'LLM Evaluations (deterministic, model-based, human)', lessons: ['evals'] },
      { t: 'Observability, Tracing / Logging', lessons: ['custo-latencia'] },
      { t: 'Content Moderation APIs', lessons: ['seguranca-etica'] },
    ],
  },
];

/** Roadmap Claude Code do roadmap.sh, na ordem do PDF (https://roadmap.sh/pdfs/roadmaps/claude-code.pdf). */
export const CLAUDE_CODE: RoadmapSection[] = [
  {
    id: 'cc-intro',
    t: 'Introduction',
    items: [
      { t: 'What is Vibe Coding?', lessons: ['claude-code-terminal'] },
      { t: 'What is a Coding Agent?', lessons: ['claude-code-terminal'] },
      { t: 'What is Agentic Loop?', lessons: ['claude-code-terminal', 'o-que-e-harness'] },
    ],
  },
  {
    id: 'cc-setup',
    t: 'Setting up Claude / Ways to use Claude',
    items: [
      { t: 'Claude CLI', lessons: ['claude-code-terminal'] },
      { t: 'Desktop App', lessons: ['claude-code-terminal'], partial: true },
      { t: 'Editor Extensions', lessons: ['claude-code-terminal'], partial: true },
      { t: 'Community Tools', lessons: ['claude-code-extensoes'], partial: true, note: 'A aula trata MCP e plugins em geral, não integrações específicas.' },
      { t: 'Subscription', lessons: ['claude-code-terminal'] },
      { t: 'API usage', lessons: ['claude-code-terminal'] },
      { t: 'Common Usecases', lessons: [] },
    ],
  },
  {
    id: 'cc-basics',
    t: 'Understand the Basics',
    items: [
      { t: 'Context', lessons: ['claude-code-custo', 'contexto-agentes'] },
      { t: 'Modes', lessons: ['claude-code-permissoes'] },
      { t: 'Models', lessons: ['claude-code-custo'] },
      { t: 'Tools', lessons: ['o-que-e-harness', 'tool-use'], partial: true, note: 'O curso explica ferramentas em geral; não lista as ferramentas embutidas do Claude Code.' },
    ],
  },
  {
    id: 'cc-diff',
    t: 'Understand the Differences',
    items: [
      { t: 'CLAUDE.md', lessons: ['claude-code-memoria', 'claude-code-extensoes'] },
      { t: 'Skills', lessons: ['claude-code-automacao', 'skills-conceito'] },
      { t: 'MCP', lessons: ['claude-code-extensoes'] },
      { t: 'Plugins', lessons: ['claude-code-extensoes'] },
      { t: 'Hooks', lessons: ['claude-code-hooks'] },
      { t: 'Subagents', lessons: ['claude-code-automacao'] },
    ],
  },
  {
    id: 'cc-cheat',
    t: 'Command Cheatsheet',
    items: [
      { t: 'Shortcuts: Ctrl+C, Ctrl+R, Esc, Esc + Esc, Shift+Tab', lessons: ['claude-code-terminal'] },
      { t: 'Prefixes: Slash Commands (/), !, \\, @', lessons: ['claude-code-terminal'] },
      { t: 'claude, claude "query", claude -p, claude -c, claude -r, claude --add-dir', lessons: ['claude-code-terminal'] },
      { t: 'Session commands: /clear, /compact, /context, /usage, /cost, /rewind, /init, /plan', lessons: ['claude-code-terminal', 'claude-code-custo'] },
      {
        t: 'Session commands: /help, /exit, /status, /export, /doctor, /config, /memory, /permissions, /model, /agents, /hooks, /mcp',
        lessons: ['claude-code-terminal'],
        partial: true,
        note: '/model, /memory, /permissions, /hooks e /mcp aparecem nas aulas de cada recurso; /help, /exit, /status, /export e /doctor não são tratados.',
      },
    ],
  },
  {
    id: 'cc-using',
    t: 'Using Claude Code',
    items: [
      { t: 'Permission Modes', lessons: ['claude-code-permissoes'] },
      { t: 'Plan Mode', lessons: ['claude-code-permissoes', 'claude-code-terminal'] },
      { t: 'Manage Sessions: Resume, Rewind', lessons: ['claude-code-terminal'] },
      { t: 'When to use what model? Opus, Sonnet, Haiku', lessons: ['claude-code-custo'] },
      { t: 'Usage Best Practices', lessons: ['claude-code-memoria', 'claude-code-custo'], partial: true },
    ],
  },
  {
    id: 'cc-config',
    t: 'CLAUDE.md, Skills, Subagents, Hooks',
    items: [
      { t: 'CLAUDE.md: How to Structure, Locations', lessons: ['claude-code-memoria'] },
      { t: 'Skills: Creating Skills, Skill Best Practices', lessons: ['claude-code-automacao', 'escrever-skill'] },
      { t: 'Subagents: Creating Subagents', lessons: ['claude-code-automacao'] },
      { t: 'Hooks: Hook Events & Matchers, Hook Types, Hook Inputs & Outputs', lessons: ['claude-code-hooks'] },
      { t: 'Hook events: SessionStart, SessionEnd, PreToolUse, PostToolUse, UserPromptSubmit, Stop', lessons: ['claude-code-hooks'] },
    ],
  },
  {
    id: 'cc-context',
    t: 'Context & Memory / Configuration',
    items: [
      { t: 'Manage Context: Use /compact and /clear', lessons: ['claude-code-custo', 'claude-code-terminal'] },
      { t: 'Be mindful of extensions', lessons: ['claude-code-custo'] },
      { t: 'Use subagents and hooks', lessons: ['claude-code-custo'] },
      { t: 'Understand Claude Pricing', lessons: ['claude-code-custo', 'claude-code-terminal'] },
      { t: 'Configuration', lessons: ['claude-code-memoria'] },
    ],
  },
  {
    id: 'cc-adv',
    t: 'Advanced Claude Code',
    items: [
      { t: 'Thinking modes & Effort', lessons: ['claude-code-custo'] },
      { t: 'Connecting Tools with MCP', lessons: ['claude-code-extensoes'] },
      { t: 'Prompt Caching', lessons: ['claude-code-custo'] },
      { t: 'Customize Status Line', lessons: ['claude-code-extensoes'] },
      { t: 'Model Configuration / Opusplan', lessons: ['claude-code-custo'] },
      { t: 'Headless mode', lessons: ['claude-code-automacao'] },
      { t: 'Output Styles', lessons: ['claude-code-extensoes'] },
      { t: 'Git Worktrees', lessons: ['claude-code-escala'] },
      { t: 'Plugins', lessons: ['claude-code-extensoes'] },
      { t: 'Code Intelligence', lessons: ['claude-code-extensoes'] },
      { t: 'Agent Team', lessons: ['claude-code-escala'] },
      { t: 'Scaling Claude', lessons: ['claude-code-escala'] },
      { t: 'Security Best Practices', lessons: ['claude-code-escala'] },
    ],
  },
  {
    id: 'cc-online',
    t: 'Na versão online do roadmap, fora do PDF',
    online: true,
    items: [
      { t: 'Auto mode', lessons: ['claude-code-permissoes'] },
      { t: 'Sandboxing', lessons: ['claude-code-escala'], partial: true },
      { t: 'Claude Agent SDK', lessons: ['o-que-e-harness'] },
      { t: 'CI/CD, GitHub Actions', lessons: ['claude-code-automacao'], partial: true, note: 'A aula mostra claude -p em scripts e CI, não a GitHub Action.' },
      { t: 'Remote Control', lessons: ['claude-code-terminal'], partial: true },
      { t: 'Dynamic workflows', lessons: [] },
      { t: 'Code Review, Ultrareview', lessons: [] },
      { t: 'Channels, Slack, Chrome', lessons: [] },
      { t: 'Cloud and Desktop scheduled tasks', lessons: [] },
    ],
  },
];

/** Roadmap Prompt Engineering, na ordem do PDF (https://roadmap.sh/pdfs/roadmaps/prompt-engineering.pdf), lido em dezembro de 2026. */
export const PROMPT_ENGINEERING: RoadmapSection[] = [
  {
    id: 'pe-intro',
    t: 'Introduction',
    items: [
      { t: 'LLMs and how they work?', lessons: ['o-que-e-llm'] },
      { t: 'What is a Prompt?', lessons: ['anatomia-prompt'] },
      { t: 'What is Prompt Engineering?', lessons: ['anatomia-prompt'] },
    ],
  },
  {
    id: 'pe-termos',
    t: 'Common Terminology',
    items: [
      { t: 'LLM', lessons: ['o-que-e-llm'] },
      { t: 'Tokens', lessons: ['tokens'] },
      { t: 'Context Window', lessons: ['contexto'] },
      { t: 'Hallucination', lessons: ['alucinacao'] },
      { t: 'Agents', lessons: ['loop-agente'] },
      { t: 'Prompt Injection', lessons: ['seguranca'] },
      { t: 'Model Weights / Parameters', lessons: ['arquitetura'] },
      { t: 'Fine-Tuning vs Prompt Engg.', lessons: ['fine-tuning'] },
      { t: 'AI vs AGI', lessons: ['engenheiro-de-ia'] },
      { t: 'RAG', lessons: ['o-que-e-rag'] },
    ],
  },
  {
    id: 'pe-modelos',
    t: 'Models offered by OpenAI, Google, Anthropic, Meta, xAI',
    items: [
      { t: 'OpenAI, Google, Anthropic, Meta, xAI', lessons: ['escolher-modelo', 'modelos-abertos'], partial: true, note: 'O curso compara modelos abertos e fechados e usa o Claude nos exemplos; não apresenta o catálogo de cada empresa.' },
    ],
  },
  {
    id: 'pe-config',
    t: 'LLM Configuration',
    items: [
      { t: 'Temperature', lessons: ['amostragem'] },
      { t: 'Top-K', lessons: ['amostragem'] },
      { t: 'Top-P', lessons: ['amostragem'] },
      { t: 'Max Tokens', lessons: ['contexto'] },
      { t: 'Stop Sequences', lessons: [] },
      { t: 'Structured Outputs', lessons: ['saida-estruturada'] },
      { t: 'Repetition Penalties', lessons: ['amostragem'] },
      { t: 'Frequency Penalty', lessons: ['amostragem'] },
      { t: 'Presence Penalty', lessons: ['amostragem'] },
    ],
  },
  {
    id: 'pe-tecnicas',
    t: 'Prompting Techniques',
    items: [
      { t: 'Zero-Shot Prompting', lessons: ['exemplos'] },
      { t: 'One-Shot / Few-Shot Prompting', lessons: ['exemplos'] },
      { t: 'System Prompting', lessons: ['anatomia-prompt'] },
      { t: 'Role Prompting', lessons: ['anatomia-prompt'] },
      { t: 'Contextual Prompting', lessons: ['anatomia-prompt'] },
      { t: 'Step-back Prompting', lessons: [] },
      { t: 'Chain of Thought (CoT) Prompting', lessons: ['raciocinio'] },
      { t: 'Self-Consistency Prompting', lessons: ['raciocinio'] },
      { t: 'Tree of Thoughts (ToT) Prompting', lessons: ['raciocinio'], partial: true },
      { t: 'ReAct Prompting', lessons: ['raciocinio', 'loop-agente'] },
      { t: 'Automatic Prompt Engineering / Use LLM to generate Prompts', lessons: [] },
    ],
  },
  {
    id: 'pe-confiabilidade',
    t: 'Improving Reliability',
    items: [
      { t: 'Prompt Debiasing', lessons: ['exemplos'], partial: true, note: 'A aula mostra o viés de rótulo dos exemplos few-shot, não técnicas de debiasing.' },
      { t: 'Prompt Ensembling', lessons: ['raciocinio'], partial: true, note: 'A autoconsistência (votar entre várias respostas) é um tipo de ensemble.' },
      { t: 'LLM Self Evaluation', lessons: ['evals'], partial: true, note: 'A aula trata o LLM como juiz de outras respostas.' },
      { t: 'Calibrating LLMs', lessons: [] },
    ],
  },
  {
    id: 'pe-praticas',
    t: 'Prompting Best Practices',
    items: [
      { t: 'Provide few-shot examples for structure or output style you need', lessons: ['exemplos'] },
      { t: 'Keep your prompts short and concise', lessons: ['anatomia-prompt'], partial: true },
      { t: 'Ask for structured output if it helps e.g. JSON, XML, Markdown, CSV etc', lessons: ['saida-estruturada'] },
      { t: 'Use variables / placeholders in your prompts for easier configuration', lessons: [] },
      { t: 'Prioritize giving clearer instructions over adding constraints', lessons: ['anatomia-prompt'], partial: true },
      { t: 'Control the maximum output length', lessons: ['contexto'] },
      { t: 'Experiment with input formats and writing styles', lessons: [] },
      { t: 'Tune sampling (temperature, top-k, top-p) for determinism vs creativity', lessons: ['amostragem'], note: 'Os modelos Claude 5.5 não aceitam mais esses parâmetros; a aula explica.' },
      { t: 'Guard against prompt injection; sanitize user text', lessons: ['seguranca'] },
      { t: 'Automate evaluation; integrate unit tests for outputs', lessons: ['evals'] },
      { t: 'Document and track prompt versions', lessons: ['evals'], partial: true },
      { t: 'Optimize for latency & cost in production pipelines', lessons: ['custo-latencia'] },
      { t: 'Document decisions, failures, and learnings for future devs', lessons: [] },
      { t: 'Delimit different sections with triple backticks or XML tags', lessons: ['anatomia-prompt'] },
    ],
  },
  {
    id: 'pe-redteam',
    t: 'AI Red Teaming',
    items: [{ t: 'AI Red Teaming', lessons: ['seguranca'], partial: true, note: 'A aula trata ataques de injeção e defesas, não um processo de red teaming.' }],
  },
];

/** Roadmap AI Agents, na ordem do PDF (https://roadmap.sh/pdfs/roadmaps/ai-agents.pdf), lido em dezembro de 2026. */
export const AI_AGENTS: RoadmapSection[] = [
  {
    id: 'ag-prereq',
    t: 'Learn the Pre-requisites',
    items: [
      { t: 'Basic Backend Development', lessons: [], note: 'Pré-requisito: o curso assume.' },
      { t: 'Git and Terminal Usage', lessons: [], note: 'Pré-requisito: o curso assume.' },
      { t: 'REST API Knowledge', lessons: [], note: 'Pré-requisito: o curso assume.' },
    ],
  },
  {
    id: 'ag-llm',
    t: 'LLM Fundamentals',
    items: [
      { t: 'Transformer Models and LLMs', lessons: ['o-que-e-llm', 'arquitetura'] },
      { t: 'Tokenization', lessons: ['tokens'] },
      { t: 'Context Windows', lessons: ['contexto'] },
      { t: 'Token Based Pricing', lessons: ['contexto', 'custo-latencia'] },
      { t: 'Temperature', lessons: ['amostragem'] },
      { t: 'Top-p', lessons: ['amostragem'] },
      { t: 'Frequency Penalty', lessons: ['amostragem'] },
      { t: 'Presence Penalty', lessons: ['amostragem'] },
      { t: 'Stopping Criteria', lessons: ['tool-use'], partial: true, note: 'O stop_reason aparece no ciclo de tool use; stop sequences, não.' },
      { t: 'Max Length', lessons: ['contexto'] },
      { t: 'Streamed vs Unstreamed Responses', lessons: ['custo-latencia', 'net-ichatclient'] },
      { t: 'Reasoning vs Standard Models', lessons: ['raciocinio', 'claude-code-custo'] },
      { t: 'Fine-tuning vs Prompt Engineering', lessons: ['fine-tuning'] },
      { t: 'Embeddings and Vector Search', lessons: ['embeddings', 'bancos-vetoriais'] },
      { t: 'Understand the Basics of RAG', lessons: ['o-que-e-rag'] },
      { t: 'Pricing of Common Models', lessons: ['contexto', 'custo-latencia'] },
      { t: 'Open Weight Models', lessons: ['modelos-abertos'] },
      { t: 'Closed Weight Models', lessons: ['escolher-modelo'] },
      { t: 'Model Families and Licences', lessons: ['modelos-abertos'], partial: true },
    ],
  },
  {
    id: 'ag-101',
    t: 'AI Agents 101',
    items: [
      { t: 'What are AI Agents?', lessons: ['loop-agente'] },
      { t: 'What are Tools?', lessons: ['tool-use'] },
      { t: 'Agent Loop: Perception, Reason and Plan, Acting, Observation & Reflection', lessons: ['loop-agente', 'o-que-e-harness'] },
      { t: 'Example Usecases: Code generation', lessons: ['claude-code-terminal'] },
      { t: 'Example Usecases: Personal assistant, Data analysis, Web Scraping, NPC / Game AI', lessons: [] },
    ],
  },
  {
    id: 'ag-prompt',
    t: 'Prompt Engineering',
    items: [
      { t: 'What is Prompt Engineering', lessons: ['anatomia-prompt'] },
      { t: 'Be specific in what you want', lessons: ['anatomia-prompt'] },
      { t: 'Provide additional context', lessons: ['anatomia-prompt'] },
      { t: 'Use relevant technical terms', lessons: [] },
      { t: 'Use Examples in your Prompt', lessons: ['exemplos'] },
      { t: 'Iterate and Test your Prompts', lessons: ['evals'] },
      { t: 'Specify Length, format etc', lessons: ['anatomia-prompt', 'saida-estruturada'] },
    ],
  },
  {
    id: 'ag-tools',
    t: 'Tools / Actions',
    items: [
      { t: 'Tool Definition: Name and Description, Input / Output Schema, Usage Examples', lessons: ['boas-ferramentas'] },
      { t: 'Tool Definition: Error Handling', lessons: ['tool-use', 'boas-ferramentas'] },
      { t: 'Examples of Tools: File System Access', lessons: ['o-que-e-harness', 'claude-code-permissoes'] },
      { t: 'Examples of Tools: Email / Slack / SMS', lessons: ['humano-no-loop'], partial: true, note: 'O laboratório tem uma ferramenta de e-mail com aprovação humana.' },
      { t: 'Examples of Tools: Web Search, Code Execution / REPL, Database Queries, API Requests', lessons: [] },
    ],
  },
  {
    id: 'ag-mcp',
    t: 'Model Context Protocol (MCP)',
    items: [
      { t: 'Core Components: MCP Hosts, MCP Client, MCP Servers', lessons: ['mcp-arquitetura'] },
      { t: 'Creating MCP Servers', lessons: ['net-mcp'] },
      { t: 'Deployment Modes: Local Desktop, Remote / Cloud', lessons: ['mcp-arquitetura', 'net-mcp'] },
    ],
  },
  {
    id: 'ag-memoria',
    t: 'Agent Memory',
    items: [
      { t: 'What is Agent Memory?', lessons: ['contexto-agentes'] },
      { t: 'Short Term Memory / Within Prompt', lessons: ['contexto-agentes'] },
      { t: 'Long Term Memory', lessons: ['contexto-agentes', 'claude-code-memoria'], partial: true },
      { t: 'Vector DB / SQL / Custom', lessons: ['bancos-vetoriais'], partial: true },
      { t: 'Episodic vs Semantic Memory', lessons: [] },
      { t: 'RAG and Vector Databases', lessons: ['o-que-e-rag', 'bancos-vetoriais'] },
      { t: 'User Profile Storage', lessons: [] },
      { t: 'Summarization / Compression', lessons: ['contexto-agentes'] },
      { t: 'Forgetting / Aging Strategies', lessons: ['contexto-agentes'], partial: true },
    ],
  },
  {
    id: 'ag-arquiteturas',
    t: 'Agent Architectures',
    items: [
      { t: 'RAG Agent', lessons: ['o-que-e-rag', 'net-rag'] },
      { t: 'ReAct (Reason + Act)', lessons: ['loop-agente', 'raciocinio'] },
      { t: 'Chain of Thought (CoT)', lessons: ['raciocinio'] },
      { t: 'Planner Executor', lessons: ['workflows'], partial: true, note: 'Próximo do padrão orquestrador e trabalhadores.' },
      { t: 'DAG Agents', lessons: ['workflows'], partial: true },
      { t: 'Tree-of-Thought', lessons: ['raciocinio'], partial: true },
    ],
  },
  {
    id: 'ag-construir',
    t: 'Building Agents',
    items: [
      { t: 'Manual (from scratch): Direct LLM API calls', lessons: ['tool-use'] },
      { t: 'Implementing the agent loop', lessons: ['loop-agente'] },
      { t: 'Parsing model output', lessons: ['saida-estruturada'] },
      { t: 'Error & Rate-limit handling', lessons: [] },
      { t: 'LLM Native "Function Calling": Anthropic Tool Use', lessons: ['tool-use'] },
      { t: 'LLM Native "Function Calling": OpenAI Functions Calling, OpenAI Assistant API, Gemini Function Calling', lessons: [] },
      { t: 'Building Using Frameworks: Langchain, LlamaIndex, Haystack, AutoGen, CrewAI, Smol Depot', lessons: [], note: 'O curso usa o Microsoft Agent Framework (trilha .NET), que não está nessa lista.' },
    ],
  },
  {
    id: 'ag-avaliacao',
    t: 'Evaluation and Testing',
    items: [
      { t: 'Metrics to Track', lessons: ['evals', 'busca-hibrida'] },
      { t: 'Unit Testing for Individual Tools', lessons: ['net-projeto'] },
      { t: 'Integration Testing for Flows', lessons: ['net-projeto'], partial: true },
      { t: 'Human in the Loop Evaluation', lessons: ['evals'], partial: true },
      { t: 'Frameworks: LangSmith, DeepEval, Ragas', lessons: ['busca-hibrida'], partial: true, note: 'Só o Ragas é citado.' },
    ],
  },
  {
    id: 'ag-monitor',
    t: 'Debugging and Monitoring',
    items: [
      { t: 'Structured logging & tracing', lessons: ['custo-latencia', 'net-ichatclient'] },
      { t: 'Observability Tools: LangSmith, Helicone, LangFuse, openllmetry', lessons: ['custo-latencia'], partial: true, note: 'O curso usa as convenções de GenAI do OpenTelemetry, não essas ferramentas.' },
    ],
  },
  {
    id: 'ag-seguranca',
    t: 'Security & Ethics',
    items: [
      { t: 'Prompt Injection / Jailbreaks', lessons: ['seguranca'] },
      { t: 'Tool sandboxing / Permissioning', lessons: ['claude-code-permissoes', 'claude-code-escala', 'humano-no-loop'] },
      { t: 'Data Privacy + PII Redaction', lessons: ['humano-no-loop'], partial: true },
      { t: 'Bias & Toxicity Guardrails', lessons: ['seguranca-etica'] },
      { t: 'Safety + Red Team Testing', lessons: ['seguranca'], partial: true },
    ],
  },
];

export interface Roadmap { id: string; t: string; url: string; pdf: string; sections: RoadmapSection[] }

export const ROADMAPS: Roadmap[] = [
  { id: 'ai-engineer', t: 'AI Engineer', url: 'https://roadmap.sh/ai-engineer', pdf: 'https://roadmap.sh/pdfs/roadmaps/ai-engineer.pdf', sections: AI_ENGINEER },
  { id: 'claude-code', t: 'Claude Code', url: 'https://roadmap.sh/claude-code', pdf: 'https://roadmap.sh/pdfs/roadmaps/claude-code.pdf', sections: CLAUDE_CODE },
  { id: 'prompt-engineering', t: 'Prompt Engineering', url: 'https://roadmap.sh/prompt-engineering', pdf: 'https://roadmap.sh/pdfs/roadmaps/prompt-engineering.pdf', sections: PROMPT_ENGINEERING },
  { id: 'ai-agents', t: 'AI Agents', url: 'https://roadmap.sh/ai-agents', pdf: 'https://roadmap.sh/pdfs/roadmaps/ai-agents.pdf', sections: AI_AGENTS },
];
