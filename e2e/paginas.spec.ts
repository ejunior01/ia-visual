import { expect, test } from '@playwright/test';
import { MODULES } from '../src/course/course';
import { watchErrors } from './helpers';

test('início lista todos os módulos', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('#/');
  await expect(page.locator('.mod-card')).toHaveCount(MODULES.length);
  expect(errors).toEqual([]);
});

for (const [hash, title] of [['#/roteiro', 'Roteiro'], ['#/glossario', 'Glossário'], ['#/recursos', 'Recursos'], ['#/lab', 'Laboratório']]) {
  test(`página ${title}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(hash);
    await expect(page.locator('main h1')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('laboratório livre carrega sob demanda', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('#/lab/tokenizer');
  await expect(page.locator('.lab-loading')).toHaveCount(0);
  await expect(page.locator('main h1')).toContainText('Tokenizador');
  expect(errors).toEqual([]);
});

test('busca com Ctrl+K leva a uma aula', async ({ page, isMobile }) => {
  test.skip(isMobile, 'atalho de teclado');
  await page.goto('#/');
  await expect(page.locator('.mod-card').first()).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.locator('input:focus')).toBeVisible();
  await page.keyboard.type('cache de prompt');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/[a-z-]+\/\d+/);
});
