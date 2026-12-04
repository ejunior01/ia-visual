import { lazy, type ComponentType } from 'react';
import type { LabKind } from '../course/types';
import type { LabProps } from './kit';

/**
 * Cada laboratório carrega sob demanda (React.lazy): o arquivo de um grupo de laboratórios só baixa quando um deles aparece.
 * Quem renderiza `comp` precisa de um <Suspense> em volta.
 */
type LabModule = Record<string, ComponentType<LabProps>>;
const loaders: Record<string, () => Promise<LabModule>> = {
  arch: () => import('./arch') as unknown as Promise<LabModule>,
  agents: () => import('./agents') as unknown as Promise<LabModule>,
  dotnet: () => import('./dotnet') as unknown as Promise<LabModule>,
  claudecode: () => import('./claudecode') as unknown as Promise<LabModule>,
  fundamentals: () => import('./fundamentals') as unknown as Promise<LabModule>,
  harness: () => import('./harness') as unknown as Promise<LabModule>,
  models: () => import('./models') as unknown as Promise<LabModule>,
  production: () => import('./production') as unknown as Promise<LabModule>,
  prompting: () => import('./prompting') as unknown as Promise<LabModule>,
  protocols: () => import('./protocols') as unknown as Promise<LabModule>,
  tools: () => import('./tools') as unknown as Promise<LabModule>,
  training: () => import('./training') as unknown as Promise<LabModule>,
  transformer: () => import('./transformer') as unknown as Promise<LabModule>,
};
const lab = (file: keyof typeof loaders, name: string) => lazy(() => loaders[file]().then((m) => ({ default: m[name] })));

export interface LabMeta { title: string; about: string; comp: ComponentType<LabProps>; sandbox?: boolean }

export const LABS: Record<LabKind, LabMeta> = {
  nexttoken: { title: 'Próxima palavra', about: 'Gere texto escolhendo, palavra por palavra, a partir de probabilidades.', comp: lab('fundamentals', 'NextTokenLab') },
  tokenizer: { title: 'Tokenizador BPE', about: 'Veja um texto virar tokens e como o número de merges muda a contagem.', comp: lab('fundamentals', 'TokenizerLab') },
  sampling: { title: 'Amostragem', about: 'Temperatura, top-k e top-p sobre uma distribuição real de logits.', comp: lab('fundamentals', 'SamplingLab') },
  context: { title: 'Janela de contexto e custo', about: 'Monte o orçamento de tokens de uma chamada e o custo mensal.', comp: lab('fundamentals', 'ContextLab') },
  training: { title: 'Pipeline de treino', about: 'A mesma pergunta respondida depois de cada fase de treino.', comp: lab('fundamentals', 'TrainingLab') },
  embeddings: { title: 'Embeddings', about: 'Palavras como vetores: similaridade de cosseno e analogias.', comp: lab('transformer', 'EmbeddingsLab') },
  attention: { title: 'Mapa de atenção', about: 'Quem olha para quem numa frase, por cabeça, com máscara causal.', comp: lab('transformer', 'AttentionLab') },
  transformer: { title: 'Arquitetura do transformer', about: 'Os blocos de um modelo só-decoder, com formas e parâmetros.', comp: lab('transformer', 'TransformerLab') },
  position: { title: 'Posição: senoidal e RoPE', about: 'Como o modelo sabe a ordem: codificação senoidal somada e rotação das queries e keys.', comp: lab('arch', 'PositionLab') },
  moe: { title: 'Mistura de especialistas', about: 'Roteador top-k, parâmetros totais e ativos, capacidade e tokens descartados.', comp: lab('arch', 'MoeLab') },
  inference: { title: 'Inferência e cache KV', about: 'Prefill, decode e por que o cache KV existe.', comp: lab('transformer', 'InferenceLab') },
  prompt: { title: 'Construtor de prompt', about: 'Ligue e desligue papel, contexto, exemplos, formato e restrições.', comp: lab('prompting', 'PromptLab') },
  fewshot: { title: 'Zero-shot vs. few-shot', about: 'Exemplos mudam formato e viés de rótulo.', comp: lab('prompting', 'FewShotLab') },
  consistency: { title: 'Autoconsistência', about: 'Várias cadeias de raciocínio e uma votação.', comp: lab('prompting', 'ConsistencyLab') },
  structured: { title: 'Saída estruturada', about: 'Valide a saída do modelo contra um JSON Schema.', comp: lab('prompting', 'StructuredLab') },
  quiz: { title: 'Verificação', about: 'Perguntas rápidas.', comp: lab('prompting', 'QuizLab'), sandbox: false },
  toolloop: { title: 'Ciclo de tool use', about: 'As mensagens reais da Messages API, passo a passo.', comp: lab('tools', 'ToolLoopLab') },
  toolschema: { title: 'Linter de ferramenta', about: 'Escreva uma definição de ferramenta que o modelo usa bem.', comp: lab('tools', 'ToolSchemaLab') },
  chunking: { title: 'Chunking', about: 'Tamanho, sobreposição e estratégia ao quebrar documentos.', comp: lab('tools', 'ChunkingLab') },
  retrieval: { title: 'Busca híbrida', about: 'BM25, vetorial, RRF e reranking, com recall e MRR.', comp: lab('tools', 'RetrievalLab') },
  agent: { title: 'Agente ReAct', about: 'Pensamento, ação e observação, com aprovação humana. Ao vivo com Claude quando disponível.', comp: lab('agents', 'AgentLab') },
  patterns: { title: 'Workflows e agentes', about: 'Encadeamento, roteamento, paralelização, orquestrador, avaliador, agente.', comp: lab('agents', 'PatternsLab') },
  contextmgmt: { title: 'Engenharia de contexto', about: 'Janela deslizante, limpeza, compactação e memória num agente longo.', comp: lab('agents', 'ContextMgmtLab') },
  multiagent: { title: 'Multiagentes e A2A', about: 'Subagentes com contexto isolado e agentes de sistemas diferentes.', comp: lab('agents', 'MultiAgentLab') },
  guardrails: { title: 'Middleware e guardrails', about: 'As camadas em volta do modelo: PII, aprovação, validação, logs.', comp: lab('agents', 'GuardrailsLab') },
  mcp: { title: 'Inspetor MCP', about: 'Mande JSON-RPC para um servidor MCP simulado (2026-07-28 e legado).', comp: lab('protocols', 'McpLab') },
  skills: { title: 'Divulgação progressiva', about: 'Quanto contexto as Agent Skills ocupam em cada nível.', comp: lab('protocols', 'SkillsLab') },
  skillmd: { title: 'Editor de SKILL.md', about: 'Valide um SKILL.md pela especificação.', comp: lab('protocols', 'SkillMdLab') },
  lora: { title: 'LoRA e QLoRA', about: 'Parâmetros treinados e memória por método e posto.', comp: lab('training', 'LoraLab') },
  alignment: { title: 'Alinhamento', about: 'Pares de preferência, perda DPO e vantagens do GRPO.', comp: lab('training', 'AlignmentLab') },
  quant: { title: 'Quantização', about: 'Memória por precisão e o efeito de outliers.', comp: lab('training', 'QuantLab') },
  speculative: { title: 'Decodificação especulativa', about: 'Rascunho rápido, verificação em paralelo.', comp: lab('training', 'SpeculativeLab') },
  evals: { title: 'Evals', about: 'Compare versões de prompt e ache regressões.', comp: lab('production', 'EvalsLab') },
  injection: { title: 'Injeção de prompt', about: 'Ataques diretos e disfarçados, defesas e a tríade letal.', comp: lab('production', 'InjectionLab') },
  harness: { title: 'Harness de longa duração', about: 'Lista de funcionalidades, notas de progresso, git, init.sh e testes ponta a ponta ao longo de várias sessões.', comp: lab('harness', 'HarnessLab') },
  claudemd: { title: 'Carregamento de CLAUDE.md', about: 'Quais arquivos de memória do Claude Code entram no contexto, em que ordem e quando.', comp: lab('harness', 'ClaudeMdLab') },
  permissions: { title: 'Permissões do Claude Code', about: 'Regras allow, ask e deny e os modos de permissão contra chamadas reais.', comp: lab('harness', 'PermissionsLab') },
  hooks: { title: 'Hooks do Claude Code', about: 'PreToolUse, PostToolUse e Stop: bloquear, formatar e não deixar parar com erro.', comp: lab('harness', 'HooksLab') },
  ann: { title: 'Busca vetorial aproximada', about: 'Um grafo navegável (a ideia do HNSW): ligações por ponto, lista de busca, recall e custo.', comp: lab('models', 'AnnLab') },
  vision: { title: 'Tokens de imagem', about: 'Quantos tokens uma imagem custa no Claude e quanto reduzir ajuda.', comp: lab('models', 'VisionLab') },
  ccterm: { title: 'Terminal do Claude Code', about: 'Qual comando, /comando ou atalho resolve cada tarefa: sessões, contexto, rewind, prefixos.', comp: lab('claudecode', 'CcTermLab') },
  cache: { title: 'Cache de prompt', about: 'O que mantém e o que derruba o cache numa sessão do Claude Code.', comp: lab('claudecode', 'CacheLab') },
  extensions: { title: 'Qual extensão usar', about: 'CLAUDE.md, skill, subagente, hook, MCP ou plugin: o gatilho de cada um.', comp: lab('claudecode', 'ExtensionsLab') },
  meai: { title: 'Pipeline de IChatClient', about: 'Monte um ChatClientBuilder com cache, chamada de função, telemetria e logs e veja a ordem das camadas mudar o resultado.', comp: lab('dotnet', 'MeaiLab') },
  cost: { title: 'Custo e latência', about: 'Modelo, cache e lote no custo mensal; trace de uma requisição.', comp: lab('production', 'CostLab') },
};

/** O que aparece enquanto o código de um laboratório baixa. */
export function LabLoading() {
  return <div className="panel lab-loading mono muted" role="status">carregando laboratório…</div>;
}
