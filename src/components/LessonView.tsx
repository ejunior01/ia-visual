import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { challengeKey, findLesson, stepLab } from '../course/course';
import { RES } from '../course/resources';
import type { LabState } from '../course/types';
import { LabLoading, LABS } from '../labs';
import { href } from '../router';
import { KEYS, write } from '../storage';
import { play } from '../sound';
import { useProgress } from '../useProgress';
import { Decode } from './Decode';
import { burst } from './Rain';
import { Rich } from './Rich';

export function LessonView({ id, step }: { id: string; step: number }) {
  const found = findLesson(id);
  const { progress, markSeen, markSolved, markDone } = useProgress();
  const [labSt, setLabSt] = useState<{ key: string; s: LabState }>({ key: '', s: {} });
  const cardRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  const lesson = found?.lesson;
  const n = lesson ? Math.min(step, lesson.steps.length - 1) : 0;
  const s = lesson?.steps[n];
  const lab = lesson && s ? stepLab(lesson, s) : null;
  const labKey = lab ? `${lab.kind}:${JSON.stringify(lab.params ?? {})}` : 'none';
  const labState = labSt.key === labKey ? labSt.s : {};
  const key = lesson ? challengeKey(lesson.id, n) : '';
  const solvedBefore = progress.solved.includes(key);
  const solvedNow = !!(s?.check && s.check(labState));
  const solved = solvedBefore || solvedNow;

  useEffect(() => {
    if (!lesson) return;
    markSeen(lesson.id, n);
    write(KEYS.last, { id: lesson.id, step: n });
    if (!first.current) play('step');
    first.current = false;
  }, [lesson, n, markSeen]);

  useEffect(() => {
    if (s?.check && solvedNow && !solvedBefore) {
      markSolved(key);
      play('success');
      burst();
      cardRef.current?.classList.remove('flash');
      void cardRef.current?.offsetWidth;
      cardRef.current?.classList.add('flash');
    }
  }, [solvedNow, solvedBefore, key, s, markSolved]);

  const onState = useCallback((st: LabState) => setLabSt({ key: labKey, s: st }), [labKey]);

  if (!found || !lesson || !s) {
    return (
      <div className="page">
        <h1>Aula não encontrada</h1>
        <p className="lede">Esse endereço não corresponde a nenhuma aula. <a href="#/">Voltar ao início</a>.</p>
      </div>
    );
  }

  const last = n === lesson.steps.length - 1;
  // passos longos ou com figuras: texto mais largo e o laboratório fixo ao lado
  const deep = s.text.includes('```fig') || s.text.split(/\s+/).length > 200;
  const Lab = lab ? LABS[lab.kind].comp : null;
  const seenMax = progress.seen[lesson.id] ?? 0;

  return (
    <article>
      <header className="lesson-head boot">
        <div className="crumbs">
          <a href="#/">início</a> / M{String(lesson.module.n).padStart(2, '0')} {lesson.module.title} / aula {found.index + 1}
        </div>
        <Decode as="h1" text={lesson.title} key={lesson.id} />
        <p className="summary">{lesson.summary}</p>
      </header>

      <nav className="stepper" aria-label="Passos da aula">
        {lesson.steps.map((st, i) => {
          const k = challengeKey(lesson.id, i);
          return (
            <button
              key={i}
              className={`${i === n ? 'on' : i <= seenMax ? 'seen' : ''}${st.check ? ' goal' : ''}${progress.solved.includes(k) ? ' solved' : ''}`}
              onClick={() => (window.location.hash = href({ page: 'lesson', id: lesson.id, step: i }))}
              aria-current={i === n ? 'step' : undefined}
              title={st.title}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>

      <div className={`lesson-grid${Lab ? '' : ' solo'}${deep ? ' deep' : ''}`}>
        <div className="panel step-card boot boot-2" ref={cardRef}>
          <div className="panel-head">
            <span className="dot" />
            <span className="ttl">passo {n + 1}/{lesson.steps.length}</span>
          </div>
          <div className="body" key={`${lesson.id}-${n}`}>
            <h2>{s.title}</h2>
            <Rich text={s.text} className="prose" />
          </div>
          {s.goal && (
            <div className={`goal-box${solved ? ' solved' : ''}`} aria-live="polite">
              <div className="gt">{solved ? '✓ desafio concluído' : '◆ desafio'}</div>
              {s.goal}
              {s.hint && !solved && (
                <details className="hint">
                  <summary>dica</summary>
                  {s.hint}
                </details>
              )}
            </div>
          )}
          <div className="step-nav">
            {n > 0 ? (
              <a className="btn ghost" href={href({ page: 'lesson', id: lesson.id, step: n - 1 })}>← anterior</a>
            ) : found.prev ? (
              <a className="btn ghost" href={href({ page: 'lesson', id: found.prev.id, step: 0 })}>← aula anterior</a>
            ) : <span />}
            {!last ? (
              <a className="btn primary" href={href({ page: 'lesson', id: lesson.id, step: n + 1 })}>próximo →</a>
            ) : (
              <a
                className="btn primary"
                href={found.next ? href({ page: 'lesson', id: found.next.id, step: 0 }) : '#/'}
                onClick={() => { markDone(lesson.id); play('commit'); }}
              >
                {found.next ? 'concluir aula →' : 'concluir o curso ✓'}
              </a>
            )}
          </div>
          {lesson.refs.length > 0 && (
            <div className="refs">
              <div className="rt">fontes desta aula</div>
              {lesson.refs.map((r) => RES[r] && <a key={r} href={RES[r].url} target="_blank" rel="noreferrer">{RES[r].title}</a>)}
            </div>
          )}
        </div>
        {Lab && lab && (
          <div className="lab-wrap boot boot-3">
            <Suspense fallback={<LabLoading />}>
              <Lab key={labKey} params={lab.params} onState={onState} />
            </Suspense>
          </div>
        )}
      </div>
    </article>
  );
}
