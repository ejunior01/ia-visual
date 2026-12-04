import { expect, type Page } from '@playwright/test';

/** Junta erros de página e de console; o teste falha no fim se houver algum. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

/** Abre um passo de aula (1-based) e espera o laboratório, se houver, terminar de carregar. */
export async function openStep(page: Page, lesson: string, step: number) {
  await page.goto(`#/${lesson}/${step}`);
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.lab-loading')).toHaveCount(0);
  await expect(page.locator('.fig-loading')).toHaveCount(0);
}

export const goal = (page: Page) => page.locator('.goal-box');

export async function expectSolved(page: Page) {
  await expect(goal(page)).toHaveClass(/solved/);
}

/** Move um <input type=range> como o usuário faria, disparando o evento que o React escuta. */
export async function setRange(page: Page, index: number, value: number) {
  await page.locator('input[type=range]').nth(index).evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}
