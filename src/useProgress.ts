import { useCallback, useEffect, useState } from 'react';
import { KEYS, read, write } from './storage';

export interface Progress {
  /** aulas concluídas */
  done: string[];
  /** desafios resolvidos: `${aula}:${passo}` */
  solved: string[];
  /** maior passo visto por aula */
  seen: Record<string, number>;
}

const EMPTY: Progress = { done: [], solved: [], seen: {} };

function load(): Progress {
  const p = read<Partial<Progress>>(KEYS.progress, EMPTY);
  return {
    done: Array.isArray(p.done) ? p.done : [],
    solved: Array.isArray(p.solved) ? p.solved : [],
    seen: p.seen && typeof p.seen === 'object' ? p.seen : {},
  };
}

const listeners = new Set<(p: Progress) => void>();
let current = load();

function set(next: Progress) {
  current = next;
  write(KEYS.progress, next);
  listeners.forEach((l) => l(next));
}

export function useProgress() {
  const [p, setP] = useState(current);
  useEffect(() => {
    listeners.add(setP);
    return () => { listeners.delete(setP); };
  }, []);

  const markSeen = useCallback((lesson: string, step: number) => {
    if ((current.seen[lesson] ?? -1) >= step) return;
    set({ ...current, seen: { ...current.seen, [lesson]: step } });
  }, []);
  const markSolved = useCallback((key: string) => {
    if (current.solved.includes(key)) return;
    set({ ...current, solved: [...current.solved, key] });
  }, []);
  const markDone = useCallback((lesson: string) => {
    if (current.done.includes(lesson)) return;
    set({ ...current, done: [...current.done, lesson] });
  }, []);
  const reset = useCallback(() => set(EMPTY), []);
  const reload = useCallback(() => set(load()), []);

  return { progress: p, markSeen, markSolved, markDone, reset, reload };
}
