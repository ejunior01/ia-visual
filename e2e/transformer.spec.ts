import { expect, test } from '@playwright/test';
import { expectSolved, goal, openStep, setRange, watchErrors } from './helpers';

/** M2 aprofundado: laboratórios novos (posição, MoE) e figuras interativas no texto. */

test('posição senoidal: dois pares com a mesma distância', async ({ page }) => {
  const errors = watchErrors(page);
  await openStep(page, 'posicao', 2);
  await expect(goal(page)).not.toHaveClass(/solved/);
  await setRange(page, 0, 40);
  await setRange(page, 1, 43);
  await expectSolved(page);
  expect(errors).toEqual([]);
});

test('RoPE: mover as duas posições mantém o produto escalar', async ({ page }) => {
  await openStep(page, 'posicao', 4);
  const score = page.locator('.stat', { hasText: 'q·k depois do RoPE' }).locator('b');
  const before = await score.textContent();
  await page.getByRole('button', { name: 'mover as duas +10' }).click();
  await expect(score).toHaveText(before!);
  await expectSolved(page);
});

test('MoE: configuração do Mixtral, depois 16 especialistas', async ({ page }) => {
  await openStep(page, 'moe', 2);
  await expect(goal(page)).not.toHaveClass(/solved/);
  await page.getByRole('group', { name: 'Especialistas por camada' }).getByRole('button', { name: '8', exact: true }).click();
  await setRange(page, 0, 2);
  await expectSolved(page);
  await expect(page.locator('.stat', { hasText: 'ativos por token' })).toContainText('12.9 B');

  await openStep(page, 'moe', 3);
  await page.getByRole('group', { name: 'Especialistas por camada' }).getByRole('button', { name: '16', exact: true }).click();
  await expectSolved(page);
  await expect(page.locator('.stat', { hasText: 'ativos por token' })).toContainText('12.9 B');
});

test('MoE: menor fator de capacidade sem descarte, com k = 1', async ({ page }) => {
  await openStep(page, 'moe', 4);
  await setRange(page, 0, 1);
  const min = Number(await page.locator('.stat', { hasText: 'menor fator sem descarte' }).locator('b').textContent());
  await setRange(page, 1, min);
  await expect(page.locator('.stat', { hasText: 'tokens descartados' }).locator('b')).toHaveText('0');
  await expectSolved(page);
});

test('figuras: atenção na mão, LayerNorm contra RMSNorm, tabela de embeddings', async ({ page }) => {
  const errors = watchErrors(page);
  await openStep(page, 'atencao', 2);
  const fig = page.locator('.fig', { hasText: 'Atenção na mão' });
  for (let i = 0; i < 5; i++) await fig.getByRole('button', { name: 'etapa →' }).click();
  await expect(fig.locator('.fig-note.mono')).toContainText('"dormiu" =');

  await openStep(page, 'arquitetura', 4);
  const norm = page.locator('.fig', { hasText: 'LayerNorm e RMSNorm' });
  await norm.getByRole('button', { name: 'somar 3 a tudo' }).click();
  await expect(norm).toContainText('A LayerNorm não mudou');

  await openStep(page, 'embeddings', 1);
  await page.locator('.chip', { hasText: 'sofá' }).click();
  await expect(page.locator('.lookup .cells.hl').first()).toContainText('31207');
  expect(errors).toEqual([]);
});
