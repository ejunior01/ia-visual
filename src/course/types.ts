/** Estado que um laboratório publica a cada mudança; os desafios leem dele. */
export type LabState = Record<string, any>;

export type LabKind =
  | 'nexttoken' | 'tokenizer' | 'sampling' | 'context' | 'training'
  | 'embeddings' | 'attention' | 'transformer' | 'inference'
  | 'prompt' | 'fewshot' | 'consistency' | 'structured' | 'quiz'
  | 'toolloop' | 'toolschema'
  | 'chunking' | 'retrieval'
  | 'agent' | 'patterns' | 'contextmgmt' | 'multiagent' | 'guardrails'
  | 'mcp' | 'skills' | 'skillmd'
  | 'lora' | 'alignment' | 'quant' | 'speculative'
  | 'evals' | 'injection' | 'cost'
  | 'harness' | 'permissions' | 'hooks' | 'claudemd'
  | 'ann' | 'vision'
  | 'ccterm' | 'cache' | 'extensions'
  | 'meai'
  | 'position' | 'moe';

export interface LabRef {
  kind: LabKind;
  params?: Record<string, unknown>;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface Step {
  title: string;
  /** Markdown mínimo (ver Rich). */
  text: string;
  /** Laboratório deste passo; se omitido, herda o da aula. `null` esconde o painel. */
  lab?: LabRef | null;
  /** Desafio: o que fazer no laboratório. */
  goal?: string;
  check?: (s: LabState) => boolean;
  /** Um estado que resolve o desafio (usado nos testes). */
  solve?: LabState;
  /** Dica opcional mostrada sob o desafio. */
  hint?: string;
}

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  lab?: LabRef;
  steps: Step[];
  /** Ids de recursos (ver resources.ts). */
  refs: string[];
}

export interface Module {
  id: string;
  n: number;
  title: string;
  tagline: string;
  lessons: Lesson[];
}

/** Módulo como escrito nos arquivos de aula: o número vem da posição em course.ts. */
export type ModuleDef = Omit<Module, 'n'>;
