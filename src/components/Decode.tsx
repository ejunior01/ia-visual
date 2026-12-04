import { createElement, useEffect, useState } from 'react';

const POOL = 'ｱｲｳｴｵｶｷｸｹｺ0123456789#$%&*+=<>/\\|ΣλΔ';

/** Texto que "decodifica": embaralha e resolve da esquerda para a direita. */
export function Decode({ text, as = 'span', className, ms = 650 }: { text: string; as?: string; className?: string; ms?: number }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const fixed = Math.floor(k * text.length);
      let out = text.slice(0, fixed);
      for (let i = fixed; i < text.length; i++) out += text[i] === ' ' ? ' ' : POOL[(Math.random() * POOL.length) | 0];
      setShown(out);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, ms]);

  return createElement(as, { className, 'aria-label': text }, <span aria-hidden="true">{shown}</span>);
}
