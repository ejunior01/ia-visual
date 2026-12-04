import type { ComponentType } from 'react';
import type { LabKind } from '../course/types';
import type { LabProps } from './kit';
import { ContextLab, NextTokenLab, SamplingLab, TokenizerLab, TrainingLab } from './fundamentals';
import { AttentionLab, EmbeddingsLab, InferenceLab, TransformerLab } from './transformer';
import { ConsistencyLab, FewShotLab, PromptLab, QuizLab, StructuredLab } from './prompting';
import { ChunkingLab, RetrievalLab, ToolLoopLab, ToolSchemaLab } from './tools';
import { AgentLab, ContextMgmtLab, GuardrailsLab, MultiAgentLab, PatternsLab } from './agents';
import { McpLab, SkillMdLab, SkillsLab } from './protocols';
import { AlignmentLab, LoraLab, QuantLab, SpeculativeLab } from './training';
import { CostLab, EvalsLab, InjectionLab } from './production';
import { ClaudeMdLab, HarnessLab, HooksLab, PermissionsLab } from './harness';
import { AnnLab, VisionLab } from './models';
import { CacheLab, CcTermLab, ExtensionsLab } from './claudecode';

export interface LabMeta { title: string; about: string; comp: ComponentType<LabProps>; sandbox?: boolean }

export const LABS: Record<LabKind, LabMeta> = {
  nexttoken: { title: 'Próxima palavra', about: 'Gere texto escolhendo, palavra por palavra, a partir de probabilidades.', comp: NextTokenLab },
  tokenizer: { title: 'Tokenizador BPE', about: 'Veja um texto virar tokens e como o número de merges muda a contagem.', comp: TokenizerLab },
  sampling: { title: 'Amostragem', about: 'Temperatura, top-k e top-p sobre uma distribuição real de logits.', comp: SamplingLab },
  context: { title: 'Janela de contexto e custo', about: 'Monte o orçamento de tokens de uma chamada e o custo mensal.', comp: ContextLab },
  training: { title: 'Pipeline de treino', about: 'A mesma pergunta respondida depois de cada fase de treino.', comp: TrainingLab },
  embeddings: { title: 'Embeddings', about: 'Palavras como vetores: similaridade de cosseno e analogias.', comp: EmbeddingsLab },
  attention: { title: 'Mapa de atenção', about: 'Quem olha para quem numa frase, por cabeça, com máscara causal.', comp: AttentionLab },
  transformer: { title: 'Arquitetura do transformer', about: 'Os blocos de um modelo só-decoder, com formas e parâmetros.', comp: TransformerLab },
  inference: { title: 'Inferência e cache KV', about: 'Prefill, decode e por que o cache KV existe.', comp: InferenceLab },
  prompt: { title: 'Construtor de prompt', about: 'Ligue e desligue papel, contexto, exemplos, formato e restrições.', comp: PromptLab },
  fewshot: { title: 'Zero-shot vs. few-shot', about: 'Exemplos mudam formato e viés de rótulo.', comp: FewShotLab },
  consistency: { title: 'Autoconsistência', about: 'Várias cadeias de raciocínio e uma votação.', comp: ConsistencyLab },
  structured: { title: 'Saída estruturada', about: 'Valide a saída do modelo contra um JSON Schema.', comp: StructuredLab },
  quiz: { title: 'Verificação', about: 'Perguntas rápidas.', comp: QuizLab, sandbox: false },
  toolloop: { title: 'Ciclo de tool use', about: 'As mensagens reais da Messages API, passo a passo.', comp: ToolLoopLab },
  toolschema: { title: 'Linter de ferramenta', about: 'Escreva uma definição de ferramenta que o modelo usa bem.', comp: ToolSchemaLab },
  chunking: { title: 'Chunking', about: 'Tamanho, sobreposição e estratégia ao quebrar documentos.', comp: ChunkingLab },
  retrieval: { title: 'Busca híbrida', about: 'BM25, vetorial, RRF e reranking, com recall e MRR.', comp: RetrievalLab },
  agent: { title: 'Agente ReAct', about: 'Pensamento, ação e observação, com aprovação humana. Ao vivo com Claude quando disponível.', comp: AgentLab },
  patterns: { title: 'Workflows e agentes', about: 'Encadeamento, roteamento, paralelização, orquestrador, avaliador, agente.', comp: PatternsLab },
  contextmgmt: { title: 'Engenharia de contexto', about: 'Janela deslizante, limpeza, compactação e memória num agente longo.', comp: ContextMgmtLab },
  multiagent: { title: 'Multiagentes e A2A', about: 'Subagentes com contexto isolado e agentes de sistemas diferentes.', comp: MultiAgentLab },
  guardrails: { title: 'Middleware e guardrails', about: 'As camadas em volta do modelo: PII, aprovação, validação, logs.', comp: GuardrailsLab },
  mcp: { title: 'Inspetor MCP', about: 'Mande JSON-RPC para um servidor MCP simulado (2026-07-28 e legado).', comp: McpLab },
  skills: { title: 'Divulgação progressiva', about: 'Quanto contexto as Agent Skills ocupam em cada nível.', comp: SkillsLab },
  skillmd: { title: 'Editor de SKILL.md', about: 'Valide um SKILL.md pela especificação.', comp: SkillMdLab },
  lora: { title: 'LoRA e QLoRA', about: 'Parâmetros treinados e memória por método e posto.', comp: LoraLab },
  alignment: { title: 'Alinhamento', about: 'Pares de preferência, perda DPO e vantagens do GRPO.', comp: AlignmentLab },
  quant: { title: 'Quantização', about: 'Memória por precisão e o efeito de outliers.', comp: QuantLab },
  speculative: { title: 'Decodificação especulativa', about: 'Rascunho rápido, verificação em paralelo.', comp: SpeculativeLab },
  evals: { title: 'Evals', about: 'Compare versões de prompt e ache regressões.', comp: EvalsLab },
  injection: { title: 'Injeção de prompt', about: 'Ataques diretos e disfarçados, defesas e a tríade letal.', comp: InjectionLab },
  harness: { title: 'Harness de longa duração', about: 'Lista de funcionalidades, notas de progresso, git, init.sh e testes ponta a ponta ao longo de várias sessões.', comp: HarnessLab },
  claudemd: { title: 'Carregamento de CLAUDE.md', about: 'Quais arquivos de memória do Claude Code entram no contexto, em que ordem e quando.', comp: ClaudeMdLab },
  permissions: { title: 'Permissões do Claude Code', about: 'Regras allow, ask e deny e os modos de permissão contra chamadas reais.', comp: PermissionsLab },
  hooks: { title: 'Hooks do Claude Code', about: 'PreToolUse, PostToolUse e Stop: bloquear, formatar e não deixar parar com erro.', comp: HooksLab },
  ann: { title: 'Busca vetorial aproximada', about: 'Um grafo navegável (a ideia do HNSW): ligações por ponto, lista de busca, recall e custo.', comp: AnnLab },
  vision: { title: 'Tokens de imagem', about: 'Quantos tokens uma imagem custa no Claude e quanto reduzir ajuda.', comp: VisionLab },
  ccterm: { title: 'Terminal do Claude Code', about: 'Qual comando, /comando ou atalho resolve cada tarefa: sessões, contexto, rewind, prefixos.', comp: CcTermLab },
  cache: { title: 'Cache de prompt', about: 'O que mantém e o que derruba o cache numa sessão do Claude Code.', comp: CacheLab },
  extensions: { title: 'Qual extensão usar', about: 'CLAUDE.md, skill, subagente, hook, MCP ou plugin: o gatilho de cada um.', comp: ExtensionsLab },
  cost: { title: 'Custo e latência', about: 'Modelo, cache e lote no custo mensal; trace de uma requisição.', comp: CostLab },
};
