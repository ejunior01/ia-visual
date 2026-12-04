import { useEffect, useRef } from 'react';

/**
 * Chuva de glifos em canvas. ~22 quadros/s, pausa com a aba oculta, quadro estático
 * com prefers-reduced-motion. Um evento `ia-burst` na window acelera a chuva por um instante
 * (usado quando um desafio é concluído).
 */
const GLYPHS = 'ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ΣλΔ∇∫≈≠<>{}[]=+*:.';

export function burst() {
  window.dispatchEvent(new Event('ia-burst'));
}

export function Rain({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c || !on) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = 16;
    let w = 0;
    let h = 0;
    let drops: number[] = [];
    let speed: number[] = [];
    let trail: string[] = [];
    let boost = 0;
    let raf = 0;
    let last = 0;
    const pick = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(w / size);
      drops = Array.from({ length: cols }, () => Math.random() * -(h / size));
      speed = Array.from({ length: cols }, () => 0.35 + Math.random() * 0.75);
      trail = Array.from({ length: cols }, pick);
      ctx.fillStyle = '#010401';
      ctx.fillRect(0, 0, w, h);
    };

    const frame = () => {
      ctx.fillStyle = 'rgba(1, 4, 1, 0.085)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${size - 2}px "Share Tech Mono", "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      for (let i = 0; i < drops.length; i++) {
        const before = Math.floor(drops[i]);
        drops[i] += speed[i] * (1 + boost * 2);
        const row = Math.floor(drops[i]);
        if (row === before) continue;
        const x = i * size;
        const y = row * size;
        // repinta a cabeça anterior em verde e desenha a nova cabeça clara
        ctx.fillStyle = Math.random() < 0.08 ? '#9dffbb' : '#1fd45a';
        ctx.fillText(trail[i], x, y - size);
        trail[i] = pick();
        ctx.fillStyle = '#e8ffef';
        ctx.fillText(trail[i], x, y);
        if (y > h && Math.random() > 0.965) {
          drops[i] = Math.random() * -12;
          speed[i] = 0.35 + Math.random() * 0.75;
        }
      }
      boost *= 0.94;
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 45) return;
      last = t;
      frame();
    };

    resize();
    if (reduce) {
      for (let i = 0; i < 120; i++) frame();
    } else raf = requestAnimationFrame(loop);

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) raf = requestAnimationFrame(loop);
    };
    const onBurst = () => { boost = 1; };
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        resize();
        if (reduce) for (let i = 0; i < 120; i++) frame();
      }, 150);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('ia-burst', onBurst);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rt);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('ia-burst', onBurst);
    };
  }, [on]);

  if (!on) return null;
  return <canvas ref={ref} className="rain" aria-hidden="true" />;
}
