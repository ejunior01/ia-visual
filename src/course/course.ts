import type { LabRef, Lesson, Module, ModuleDef, Step } from './types';
import { M1 } from './fundamentos';
import { M2 } from './transformer';
import { M3, M4 } from './prompts';
import { M5, M6 } from './agentes';
import { M7, M8 } from './protocolos';
import { M9, M10 } from './avancado';
import { MH } from './harness';
import { MDOTNET } from './dotnet';
import { EXTRA_STEPS, L_ENGENHEIRO, L_ETICA, L_VETORIAL, MP } from './praticas';
import { CC_EXTRA_STEPS, L_CC_CUSTO, L_CC_ESCALA, L_CC_EXTENSOES, L_CC_TERMINAL } from './claudecode';

const ALL_EXTRAS = [...EXTRA_STEPS, ...CC_EXTRA_STEPS];

/** Insere aulas novas sem mexer nos arquivos dos módulos. */
function withLessons(m: ModuleDef, add: { lesson: Lesson; after: string | null }[]): ModuleDef {
  const lessons = [...m.lessons];
  for (const { lesson, after } of add) {
    const i = after === null ? 0 : lessons.findIndex((l) => l.id === after) + 1;
    if (after !== null && i === 0) throw new Error(`aula ${after} não existe`);
    lessons.splice(i, 0, lesson);
  }
  return { ...m, lessons };
}

/**
 * Passos extras vão no fim da aula: os desafios são salvos por índice de passo
 * (challengeKey), e assim o progresso de quem já fez a aula continua válido.
 */
function withExtras(m: Module): Module {
  return {
    ...m,
    lessons: m.lessons.map((l) => {
      const extra = ALL_EXTRAS.filter((e) => e.lesson === l.id);
      if (!extra.length) return l;
      const refs = [...new Set([...l.refs, ...extra.flatMap((e) => e.refs)])];
      return { ...l, refs, steps: [...l.steps, ...extra.map((e) => e.step)] };
    }),
  };
}

/**
 * O arquivo harness.ts guarda as duas primeiras aulas (harness) e as de Claude Code; aqui elas viram dois módulos.
 * O progresso é salvo por id de aula, então mudar o módulo de uma aula não perde nada.
 */
const HARNESS_LESSONS = ['o-que-e-harness', 'harness-longo'];
const MH_ALL = withLessons(MH, [
  { lesson: L_CC_TERMINAL, after: 'harness-longo' },
  { lesson: L_CC_CUSTO, after: 'claude-code-hooks' },
  { lesson: L_CC_EXTENSOES, after: 'claude-code-custo' },
  { lesson: L_CC_ESCALA, after: 'claude-code-automacao' },
]);
const M_HARNESS: ModuleDef = { ...MH_ALL, lessons: MH_ALL.lessons.filter((l) => HARNESS_LESSONS.includes(l.id)) };
const M_CLAUDE_CODE: ModuleDef = {
  id: 'claude-code',
  title: 'Claude Code',
  tagline: 'Um harness pronto no terminal: sessões e comandos, CLAUDE.md, permissões, hooks, custo, extensões, subagentes e uso em escala.',
  lessons: MH_ALL.lessons.filter((l) => !HARNESS_LESSONS.includes(l.id)),
};

export const MODULES: Module[] = ([
  withLessons(M1, [{ lesson: L_ENGENHEIRO, after: null }]),
  M2,
  MP,
  M3,
  M4,
  withLessons(M5, [{ lesson: L_VETORIAL, after: 'busca-hibrida' }]),
  M6,
  M7,
  M8,
  M_HARNESS,
  M_CLAUDE_CODE,
  M9,
  withLessons(M10, [{ lesson: L_ETICA, after: 'seguranca' }]),
  MDOTNET,
] as ModuleDef[]).map((m, i) => withExtras({ ...m, n: i + 1 }));

export const LESSONS: (Lesson & { module: Module })[] = MODULES.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));

export function findLesson(id: string) {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i < 0 ? null : { lesson: LESSONS[i], index: i, prev: LESSONS[i - 1], next: LESSONS[i + 1] };
}

/** Laboratório efetivo de um passo: o do passo, ou o da aula; null esconde. */
export function stepLab(lesson: Lesson, step: Step): LabRef | null {
  if (step.lab === null) return null;
  return step.lab ?? lesson.lab ?? null;
}

export const challengeKey = (lessonId: string, step: number) => `${lessonId}:${step}`;

export function challengesOf(lesson: Lesson) {
  return lesson.steps.map((s, i) => (s.check ? challengeKey(lesson.id, i) : null)).filter(Boolean) as string[];
}

export const TOTAL_CHALLENGES = LESSONS.reduce((n, l) => n + challengesOf(l).length, 0);
