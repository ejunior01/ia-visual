import { useEffect, useRef, useState } from 'react';
import { challengeKey, LESSONS, MODULES, TOTAL_CHALLENGES } from './course/course';
import { href, useRoute } from './router';
import { exportBackup, importBackup, KEYS, read, write } from './storage';
import { onSoundChange, play, setSound, soundOn } from './sound';
import { useProgress } from './useProgress';
import { useSampler } from './labs/kit';
import { Rain } from './components/Rain';
import { LessonView } from './components/LessonView';
import { Glossary, Home, LabsPage, Palette, Resources, Roadmap } from './components/Pages';

const NAV = [
  { page: 'home', l: 'Curso', to: '#/' },
  { page: 'labs', l: 'Laboratório', to: '#/lab' },
  { page: 'roteiro', l: 'Roteiro', to: '#/roteiro' },
  { page: 'glossario', l: 'Glossário', to: '#/glossario' },
  { page: 'recursos', l: 'Recursos', to: '#/recursos' },
];

export function App() {
  const route = useRoute();
  const { progress, reset, reload } = useProgress();
  const sampler = useSampler();
  const [rain, setRain] = useState(() => read<boolean>(KEYS.rain, true));
  const [sound, setSnd] = useState(soundOn());
  const [side, setSide] = useState(false);
  const [palette, setPalette] = useState(false);
  const [toast, setToast] = useState('');
  const toastT = useRef(0);

  useEffect(() => onSoundChange(setSnd), []);
  useEffect(() => {
    setSide(false);
    window.scrollTo({ top: 0 });
  }, [route.page, route.page === 'lesson' ? route.id : '', route.page === 'lesson' ? route.step : 0]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((p) => !p);
        play('open');
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  useEffect(() => {
    const t = route.page === 'lesson' ? LESSONS.find((l) => l.id === route.id)?.title : NAV.find((n) => n.page === route.page)?.l;
    document.title = t && route.page !== 'home' ? `${t} · IA Visual` : 'IA Visual';
  }, [route]);

  const say = (m: string) => {
    setToast(m);
    clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(''), 2600);
  };

  const inLesson = route.page === 'lesson';
  const currentModule = inLesson ? LESSONS.find((l) => l.id === route.id)?.module.id : undefined;

  return (
    <>
      <Rain on={rain} />
      <div className="crt" aria-hidden="true" />
      <div className="app">
        <header className="top">
          {inLesson && (
            <button className="icon-btn menu-btn" onClick={() => setSide((s) => !s)} aria-label="Abrir lista de aulas" aria-expanded={side}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          )}
          <a className="logo" href="#/" aria-label="IA Visual, início">IA<b>//</b>VISUAL<span className="cursor" /></a>
          <nav className="nav" aria-label="Principal">
            {NAV.map((n) => (
              <a key={n.page} href={n.to} className={route.page === n.page || (n.page === 'home' && inLesson) ? 'on' : ''} onClick={() => play('tab')}>{n.l}</a>
            ))}
          </nav>
          <div className="top-right">
            <span className={`live-badge${sampler ? ' on' : ''}`} title={sampler ? 'Laboratórios podem chamar o Claude' : 'Fora de um visualizador do Claude, tudo roda simulado'}>{sampler ? '● claude ao vivo' : '○ simulado'}</span>
            <span className="progress-pill" title="Desafios concluídos"><b>{progress.solved.length}</b>/{TOTAL_CHALLENGES} ◆</span>
            <button className="icon-btn" onClick={() => { setPalette(true); play('open'); }} aria-label="Buscar (Ctrl+K)" title="Buscar (Ctrl+K)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </button>
            <button
              className={`icon-btn${rain ? ' on' : ''}`}
              onClick={() => { const v = !rain; setRain(v); write(KEYS.rain, v); play(v ? 'power-on' : 'power-off'); }}
              aria-pressed={rain}
              aria-label="Chuva de código no fundo"
              title="Chuva de código no fundo"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3v6M12 3v12M18 3v8M6 13v2M18 15v6M12 19v2" /></svg>
            </button>
            <button className={`icon-btn${sound ? ' on' : ''}`} onClick={() => setSound(!sound)} aria-pressed={sound} aria-label="Som" title="Som">
              {sound ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="m16 9 6 6M22 9l-6 6" /></svg>
              )}
            </button>
          </div>
        </header>

        {inLesson ? (
          <div className="shell">
            {side && <div className="scrim" onClick={() => setSide(false)} />}
            <Sidebar open={side} current={route.id} currentModule={currentModule} progress={progress} onReset={() => { reset(); say('Progresso zerado.'); }} onImported={() => { reload(); say('Backup importado.'); }} say={say} />
            <main className="main" id="conteudo">
              <LessonView id={route.id} step={route.step} />
            </main>
          </div>
        ) : (
          <main id="conteudo">
            <div className="mobile-nav">
              {NAV.map((n) => <a key={n.page} href={n.to} className={route.page === n.page ? 'on' : ''}>{n.l}</a>)}
            </div>
            {route.page === 'home' && <Home />}
            {route.page === 'labs' && <LabsPage kind={route.kind} />}
            {route.page === 'glossario' && <Glossary />}
            {route.page === 'recursos' && <Resources />}
            {route.page === 'roteiro' && <Roadmap />}
          </main>
        )}
      </div>
      {palette && <Palette onClose={() => setPalette(false)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function Sidebar({ open, current, currentModule, progress, onReset, onImported, say }: {
  open: boolean;
  current: string;
  currentModule?: string;
  progress: ReturnType<typeof useProgress>['progress'];
  onReset: () => void;
  onImported: () => void;
  say: (m: string) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>(() => (currentModule ? [currentModule] : []));
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (currentModule) setExpanded((e) => (e.includes(currentModule) ? e : [...e, currentModule]));
  }, [currentModule]);

  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  // baixa o arquivo e também copia o JSON: dentro de visualizadores que bloqueiam downloads, a cópia ainda funciona
  const download = async () => {
    const json = exportBackup();
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const d = new Date();
      a.download = `ia-visual-progresso-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { /* download bloqueado */ }
    try {
      await navigator.clipboard.writeText(json);
      say('Backup baixado e copiado para a área de transferência.');
    } catch {
      say('Backup baixado.');
    }
  };

  return (
    <aside className={`side${open ? ' open' : ''}`} aria-label="Aulas">
      {MODULES.map((m) => {
        const isOpen = expanded.includes(m.id);
        const done = m.lessons.filter((l) => progress.done.includes(l.id)).length;
        return (
          <div key={m.id} className={`side-mod${isOpen ? ' open' : ''}`}>
            <button onClick={() => { setExpanded((e) => (isOpen ? e.filter((x) => x !== m.id) : [...e, m.id])); play('tab'); }} aria-expanded={isOpen}>
              <span className="mn">M{String(m.n).padStart(2, '0')}</span>
              <span className="mt">{m.title}</span>
              <span className="mc">{done}/{m.lessons.length}</span>
              <span className="chev">›</span>
            </button>
            {isOpen && (
              <ul className="side-lessons">
                {m.lessons.map((l) => {
                  const ch = l.steps.map((s, i) => (s.check ? challengeKey(l.id, i) : '')).filter(Boolean);
                  const solved = ch.filter((k) => progress.solved.includes(k)).length;
                  const isDone = progress.done.includes(l.id);
                  return (
                    <li key={l.id}>
                      <a href={href({ page: 'lesson', id: l.id, step: 0 })} className={l.id === current ? 'on' : ''} aria-current={l.id === current ? 'page' : undefined}>
                        <span className={`st${isDone ? ' done' : ''}`}>{isDone ? '✓' : progress.seen[l.id] !== undefined ? '›' : '·'}</span>
                        <span style={{ flex: 1 }}>{l.title}</span>
                        {ch.length > 0 && <span className="st" style={{ width: 'auto' }}>{solved}/{ch.length}◆</span>}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      <div className="side-foot">
        Salvo automaticamente neste navegador.
        <div className="row">
          <button onClick={download}>exportar</button>
          <button onClick={() => fileRef.current?.click()}>importar</button>
          <button onClick={() => { if (armed) { setArmed(false); onReset(); } else setArmed(true); }} className={armed ? 'danger' : ''}>{armed ? 'confirmar?' : 'zerar'}</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (importBackup(await f.text())) onImported();
            else say('Arquivo inválido.');
            e.target.value = '';
          }}
        />
      </div>
    </aside>
  );
}
