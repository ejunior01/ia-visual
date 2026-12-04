import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LabState } from '../course/types';
import { explainError, getSampler, type SampleOpts, type Sampler } from '../ai/claude';
import { play } from '../sound';

export interface LabProps {
  params?: Record<string, unknown>;
  onState: (s: LabState) => void;
}

/** Publica o estado do laboratório quando ele muda (comparação por JSON). */
export function useReport(onState: (s: LabState) => void, state: LabState) {
  const key = JSON.stringify(state);
  const ref = useRef(onState);
  ref.current = onState;
  useEffect(() => {
    ref.current(JSON.parse(key));
  }, [key]);
}

export function Frame({ title, kind, children, actions }: { title: string; kind: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="panel lab boot" aria-label={`Laboratório: ${title}`}>
      <div className="panel-head">
        <span className="dot" />
        <span className="ttl">{title}</span>
        <span className="sp" />
        {actions}
        <span>lab/{kind}</span>
      </div>
      <div className="lab-body">{children}</div>
    </section>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, fmt }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="ctl">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          play('tick');
          onChange(Number(e.target.value));
        }}
      />
      <output>{fmt ? fmt(value) : value}</output>
    </label>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[] | T[]; onChange: (v: T) => void; label?: string }) {
  const opts = (options as (T | { v: T; l: string })[]).map((o) => (typeof o === 'string' ? { v: o, l: o } : o));
  return (
    <div className="seg" role="group" aria-label={label}>
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          className={o.v === value ? 'on' : ''}
          aria-pressed={o.v === value}
          onClick={() => {
            play('tab');
            onChange(o.v);
          }}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`check${checked ? ' on' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          play('tab');
          onChange(e.target.checked);
        }}
      />
      {label}
    </label>
  );
}

export function Bars({ items, max, onPick, fmtV }: { items: { label: string; v: number; off?: boolean; top?: boolean }[]; max?: number; onPick?: (label: string) => void; fmtV?: (v: number) => string }) {
  const m = max ?? Math.max(...items.map((i) => i.v), 1e-9);
  return (
    <div className="bars">
      {items.map((it) => (
        <div
          key={it.label}
          className={`bar${it.off ? ' off' : ''}${onPick ? ' click' : ''}${it.top ? ' top' : ''}`}
          onClick={onPick ? () => onPick(it.label) : undefined}
          role={onPick ? 'button' : undefined}
          tabIndex={onPick ? 0 : undefined}
          onKeyDown={onPick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(it.label)) : undefined}
        >
          <span className="bl">{it.label}</span>
          <span className="bt"><i style={{ width: `${Math.max(0, Math.min(100, (it.v / m) * 100))}%` }} /></span>
          <span className="bv">{fmtV ? fmtV(it.v) : `${(it.v * 100).toFixed(1)}%`}</span>
        </div>
      ))}
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warn' | 'bad' }) {
  return (
    <div className={`stat${tone ? ` ${tone}` : ''}`}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

/** JSON com realce simples (as strings são escapadas pelo React). */
export function Json({ value, className }: { value: unknown; className?: string }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  const parts: ReactNode[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|\b(true|false|null)\b/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<span key={i++} className={m[2] ? 'k' : 's'}>{m[1]}</span>, m[2] ?? '');
    else if (m[3]) parts.push(<span key={i++} className="n">{m[3]}</span>);
    else parts.push(<span key={i++} className="b">{m[4]}</span>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <pre className={`json${className ? ` ${className}` : ''}`}>{parts}</pre>;
}

/** Disponibilidade do Claude ao vivo (null enquanto carrega ou fora de um visualizador). */
export function useSampler() {
  const [s, setS] = useState<Sampler | null>(null);
  useEffect(() => {
    let alive = true;
    getSampler().then((x) => alive && setS(() => x));
    return () => { alive = false; };
  }, []);
  return s;
}

/** Botão + saída para rodar algo no Claude ao vivo. Some quando indisponível. */
export function LiveRun({ label, build, onDone, opts }: { label: string; build: () => Parameters<Sampler>[0]; onDone?: (text: string) => void; opts?: Omit<SampleOpts, 'onText' | 'signal'> }) {
  const sampler = useSampler();
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState('');
  const [err, setErr] = useState('');
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  if (!sampler || hidden) return null;
  const run = async () => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    setErr('');
    setOut('');
    play('send');
    try {
      const r = await sampler(build(), { modelTier: 'quick', cache: false, ...opts, signal: c.signal, onText: ({ text }) => setOut(text) });
      setOut(r.text);
      onDone?.(r.text);
      play('success');
    } catch (e) {
      const x = explainError(e);
      if (x.hide) setHidden(true);
      else setErr(x.message);
      play('error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="live">
      <div className="row">
        <button className="btn primary small" onClick={run} disabled={busy}>
          {busy ? <span className="spinner" /> : '▶'} {label}
        </button>
        {busy && <button className="btn small ghost" onClick={() => ctrl.current?.abort()}>cancelar</button>}
        <span className="muted mono" style={{ fontSize: 12 }}>Claude ao vivo</span>
      </div>
      {err && <p className="lab-note bad-t">{err}</p>}
      {out && <div className="out">{out}</div>}
    </div>
  );
}
