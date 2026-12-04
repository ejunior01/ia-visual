/**
 * Ponte para o Claude ao vivo, quando a página roda dentro de um visualizador do Claude
 * (artifact com a capacidade `sample`). Fora dele (GitHub Pages, dev local) `getSampler()`
 * devolve null e os laboratórios ficam no modo simulado.
 */
export interface SampleTool {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  execute: (input: any) => unknown | Promise<unknown>;
}

export interface SampleOpts {
  onText?: (e: { text: string; delta?: string }) => void;
  signal?: AbortSignal;
  tools?: SampleTool[];
  modelTier?: 'quick' | 'default' | 'complex';
  cache?: boolean;
}

export type Sampler = ((input: string | { role: 'user' | 'assistant'; content: string }[], opts?: SampleOpts) => Promise<{ text: string; truncated?: boolean }>) & {
  limits?: () => Promise<{ tools?: boolean }>;
};

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<unknown> };
  }
}

let pending: Promise<Sampler | null> | null = null;

export function getSampler(): Promise<Sampler | null> {
  if (!pending) {
    pending = (async () => {
      try {
        if (typeof window === 'undefined' || !window.claude?.use) return null;
        const s = await window.claude.use('sample');
        return (s as Sampler) ?? null;
      } catch {
        return null;
      }
    })();
  }
  return pending;
}

/** Códigos de erro que significam "esconda o recurso". */
const HIDE = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'tools_unavailable']);

export function explainError(e: unknown): { hide: boolean; message: string } {
  const code = (e as { code?: string })?.code ?? '';
  if (HIDE.has(code)) return { hide: true, message: 'O Claude ao vivo não está disponível nesta visualização. Use o modo simulado.' };
  if (code === 'rate_limited') return { hide: false, message: 'Muitas chamadas em pouco tempo. Espere alguns segundos e tente de novo.' };
  if ((e as Error)?.name === 'AbortError') return { hide: false, message: 'Cancelado.' };
  return { hide: false, message: (e as { message?: string })?.message ?? 'Falha ao chamar o Claude.' };
}
