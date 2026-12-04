import { expect, test } from '@playwright/test';
import { LESSONS } from '../src/course/course';
import { openStep, watchErrors } from './helpers';

/**
 * Todo passo de toda aula abre sem erro, com o laboratório carregado, sem markdown cru na tela
 * e, no celular, sem rolagem horizontal.
 */
for (const lesson of LESSONS) {
  test(`aula ${lesson.id}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    for (let s = 1; s <= lesson.steps.length; s++) {
      await openStep(page, lesson.id, s);
      await expect(page.locator('main h2, main h3').filter({ hasText: lesson.steps[s - 1].title }).first()).toBeVisible();
      // o título (h1) passa por uma animação que embaralha caracteres; fica de fora
      const text = await page.locator('main').evaluate((m) => {
        const c = m.cloneNode(true) as HTMLElement;
        c.querySelectorAll('h1').forEach((h) => h.remove());
        return c.textContent ?? '';
      });
      expect(text, `${lesson.id}/${s}: markdown cru`).not.toMatch(/(^|[^/])\*\*(?!\/)|\\`|\$\{/);
      // marcações do formato rico (notas, seções recolhíveis, tabelas, blocos) só no texto do passo: laboratórios podem mostrar markdown de propósito
      const card = (await page.locator('.step-card .body').textContent()) ?? '';
      expect(card, `${lesson.id}/${s}: marcação crua`).not.toMatch(/\[!(fonte|erro|nota|conta)\]|\+\+\+|\|---|```/);
      if (info.project.name === 'celular') {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${lesson.id}/${s}: rolagem horizontal`).toBeLessThanOrEqual(1);
      }
    }
    expect(errors).toEqual([]);
  });
}
