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

export interface Roadmap { id: string; t: string; url: string; pdf: string; sections: RoadmapSection[] }

export const ROADMAPS: Roadmap[] = [
  { id: 'ai-engineer', t: 'AI Engineer', url: 'https://roadmap.sh/ai-engineer', pdf: 'https://roadmap.sh/pdfs/roadmaps/ai-engineer.pdf', sections: AI_ENGINEER },
  { id: 'claude-code', t: 'Claude Code', url: 'https://roadmap.sh/claude-code', pdf: 'https://roadmap.sh/pdfs/roadmaps/claude-code.pdf', sections: CLAUDE_CODE },
];
