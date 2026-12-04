/** Persistência em localStorage, com chaves versionadas `ia-visual:*`. Falhas (modo privado, cota) são ignoradas. */
export const KEYS = {
  progress: 'ia-visual:progress:v1',
  last: 'ia-visual:last',
  sound: 'ia-visual:sound',
  rain: 'ia-visual:rain',
  labs: 'ia-visual:labs:v1',
} as const;

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sem espaço ou sem acesso */
  }
}

export function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Backup de tudo que o curso salvou. */
export function exportBackup(): string {
  const out: Record<string, unknown> = {};
  for (const k of Object.values(KEYS)) {
    const v = read<unknown>(k, undefined);
    if (v !== undefined) out[k] = v;
  }
  return JSON.stringify({ app: 'ia-visual', at: new Date().toISOString(), data: out }, null, 2);
}

export function importBackup(json: string): boolean {
  try {
    const parsed = JSON.parse(json) as { app?: string; data?: Record<string, unknown> };
    if (parsed.app !== 'ia-visual' || !parsed.data) return false;
    const allowed = new Set<string>(Object.values(KEYS));
    for (const [k, v] of Object.entries(parsed.data)) if (allowed.has(k)) write(k, v);
    return true;
  } catch {
    return false;
  }
}
