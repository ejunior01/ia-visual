import { LESSONS, MODULES, stepLab } from './course';
import { RES, RESOURCES } from './resources';
import { GLOSSARY } from './glossary';
import { ROADMAPS } from './roadmap';
import { LABS } from '../labs/index';
import { chunk, chunkAnswer, evaluate, MANUAL } from '../ai/rag';
import { trainMemoryGB, weightsGB, kvCacheGB, speedup, modelLora } from '../ai/train';
import { fewShotRun, FEW_EXAMPLES, simulateContext } from '../ai/sims';

describe('currículo', () => {
  it('ids de aula únicos e sem caracteres estranhos', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^[a-z0-9-]+$/));
    expect(MODULES).toHaveLength(14);
    MODULES.forEach((m, i) => expect(m.n).toBe(i + 1));
  });

  it('todo laboratório usado existe e toda referência existe', () => {
    for (const l of LESSONS) {
      for (const r of l.refs) expect(RES[r], `${l.id} → ${r}`).toBeTruthy();
      l.steps.forEach((s) => {
        const lab = stepLab(l, s);
        if (lab) expect(LABS[lab.kind], `${l.id}: ${lab.kind}`).toBeTruthy();
        if (s.check) expect(lab, `${l.id}: desafio sem laboratório`).toBeTruthy();
      });
    }
  });

  it('cada desafio: não resolvido no vazio, resolvido com a solução', () => {
    for (const l of LESSONS)
      l.steps.forEach((s, i) => {
        if (!s.check) return;
        expect(s.solve, `${l.id}#${i + 1} sem solve`).toBeTruthy();
        expect(!!s.check({}), `${l.id}#${i + 1} resolvido no vazio`).toBe(false);
        expect(!!s.check(s.solve!), `${l.id}#${i + 1} solve não resolve`).toBe(true);
        expect(s.goal, `${l.id}#${i + 1} sem goal`).toBeTruthy();
      });
  });

  it('quizzes bem formados', () => {
    for (const l of LESSONS)
      l.steps.forEach((s) => {
        const lab = stepLab(l, s);
        if (lab?.kind !== 'quiz') return;
        const qs = (lab.params?.questions ?? []) as { options: string[]; answer: number }[];
        expect(qs.length).toBeGreaterThan(0);
        qs.forEach((q) => expect(q.answer).toBeLessThan(q.options.length));
      });
  });

  it('o roteiro aponta só para aulas existentes, e toda aula nova do roadmap aparece nele', () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    const used = new Set<string>();
    for (const rm of ROADMAPS) for (const s of rm.sections) for (const it of s.items) it.lessons.forEach((id) => { expect(ids.has(id), `${s.t} → ${id}`).toBe(true); used.add(id); });
    ['engenheiro-de-ia', 'escolher-modelo', 'modelos-abertos', 'multimodal', 'bancos-vetoriais', 'seguranca-etica', 'claude-code-terminal', 'claude-code-custo', 'claude-code-extensoes', 'claude-code-escala'].forEach((id) => expect(used.has(id), id).toBe(true));
  });

  it('passos extras entram no fim da aula, sem mudar o índice dos desafios antigos', () => {
    const emb = LESSONS.find((l) => l.id === 'embeddings')!;
    expect(emb.steps[emb.steps.length - 1].title).toBe('Para que mais servem embeddings');
  });

  it('toda aula cita ao menos uma fonte', () => {
    for (const l of LESSONS) expect(l.refs.length, l.id).toBeGreaterThan(0);
  });

  it('glossário aponta para aulas existentes e recursos têm https', () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    GLOSSARY.forEach((t) => t.lesson && expect(ids.has(t.lesson), t.term).toBe(true));
    RESOURCES.forEach((r) => expect(r.url.startsWith('https://')).toBe(true));
    expect(new Set(RESOURCES.map((r) => r.id)).size).toBe(RESOURCES.length);
  });
});

describe('os desafios são possíveis nos laboratórios', () => {
  it('chunking fixo com sobreposição completa a resposta', () => {
    let ok = false;
    for (let size = 8; size <= 80 && !ok; size++) for (let ov = 0; ov <= 30 && !ok; ov++) ok = chunkAnswer(chunk(MANUAL, 'fixo', size, ov)).complete;
    expect(ok).toBe(true);
  });
  it('híbrida + rerank chega a MRR 0,9; BM25 sozinho não', () => {
    expect(evaluate('hibrida', true, 1).mrr).toBeGreaterThanOrEqual(0.9);
    expect(evaluate('bm25', false, 1).mrr).toBeLessThan(0.9);
  });
  it('70B: QLoRA cabe em 80 GB; 4 bits cabe em 48 GB com 8k', () => {
    const lp = modelLora(8192, 28672, 80, 16, { attn: true, mlp: true }) / 1e6;
    expect(trainMemoryGB(70, 'qlora', lp)).toBeLessThanOrEqual(80);
    expect(trainMemoryGB(70, 'lora', lp)).toBeGreaterThan(80);
    expect(weightsGB(70, 4.5) + kvCacheGB(80, 8, 128, 8192, 1) + 1).toBeLessThanOrEqual(48);
    expect(weightsGB(70, 8) + kvCacheGB(80, 8, 128, 8192, 1) + 1).toBeGreaterThan(48);
  });
  it('especulativa passa de 2,5× com parâmetros alcançáveis', () => {
    expect(speedup(0.9, 6, 0.03)).toBeGreaterThanOrEqual(2.5);
    expect(speedup(0.7, 4, 0.05)).toBeLessThan(2.5);
  });
  it('few-shot: 100% é alcançável e o padrão (0 exemplos) não', () => {
    expect(fewShotRun(FEW_EXAMPLES).accuracy).toBe(1);
    expect(fewShotRun([]).accuracy).toBeLessThan(1);
  });
  it('contexto: há estratégia que cumpre o desafio em 64k', () => {
    const ok = (['janela', 'limpar', 'compactar', 'memoria'] as const).filter((s) => {
      const sim = simulateContext(s, 64);
      return !sim.some((t) => t.tokens > 64000) && sim.at(-1)!.facts.every(Boolean);
    });
    expect(ok.length).toBeGreaterThan(0);
  });
});

describe('formato rico', () => {
  it('toda figura citada nas aulas existe', async () => {
    const { FIGS } = await import('../figures');
    const { MODULES } = await import('./course');
    for (const m of MODULES) for (const l of m.lessons) for (const s of l.steps) {
      for (const mm of s.text.matchAll(/```fig\n([^\n]+)/g)) expect(FIGS[mm[1].trim()], `${l.id}: ${mm[1]}`).toBeDefined();
    }
  });

  it('pieces separa código, figuras e seções recolhíveis', async () => {
    const { pieces } = await import('../components/Rich');
    const p = pieces('a\n\n```fig\nlookup\n```\n\n+++ Título\ndentro\n+++\n\nfim');
    expect(p.map((x) => x.t)).toEqual(['md', 'code', 'md', 'more', 'md']);
  });
});

describe('profundidade dos módulos aprofundados', () => {
  // módulos já reescritos no formato novo; os outros entram aqui conforme forem aprofundados
  const DEEP = ['transformer'];
  const words = (t: string) => t.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  it('cada aula tem pelo menos 1000 palavras, uma figura e notas com fonte ou conta', async () => {
    const { MODULES } = await import('./course');
    for (const m of MODULES.filter((x) => DEEP.includes(x.id))) for (const l of m.lessons) {
      const text = l.steps.map((s) => s.text).join('\n\n');
      expect(words(text), `${l.id}: palavras`).toBeGreaterThanOrEqual(1000);
      expect(l.steps.some((s) => s.text.includes('```fig')) || l.steps.some((s) => s.check), `${l.id}: figura ou desafio`).toBe(true);
      expect(/\[!(conta|erro|nota|fonte)\]/.test(text), `${l.id}: notas`).toBe(true);
    }
  });
});
