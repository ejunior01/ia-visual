import { useEffect, useState } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'lesson'; id: string; step: number }
  | { page: 'labs'; kind?: string }
  | { page: 'glossario' }
  | { page: 'recursos' }
  | { page: 'roteiro' };

export function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return { page: 'home' };
  if (parts[0] === 'lab') return { page: 'labs', kind: parts[1] };
  if (parts[0] === 'glossario') return { page: 'glossario' };
  if (parts[0] === 'recursos') return { page: 'recursos' };
  if (parts[0] === 'roteiro') return { page: 'roteiro' };
  return { page: 'lesson', id: parts[0], step: Math.max(0, (parseInt(parts[1] ?? '1', 10) || 1) - 1) };
}

export function href(r: Route): string {
  switch (r.page) {
    case 'home': return '#/';
    case 'lesson': return `#/${r.id}/${r.step + 1}`;
    case 'labs': return r.kind ? `#/lab/${r.kind}` : '#/lab';
    default: return `#/${r.page}`;
  }
}

export function go(r: Route) {
  window.location.hash = href(r);
}

export function useRoute() {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
