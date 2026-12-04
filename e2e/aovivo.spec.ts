import { expect, test } from '@playwright/test';
import { openStep, watchErrors } from './helpers';

/**
 * Os laboratórios ao vivo só aparecem num visualizador do Claude (window.claude.use('sample')).
 * Aqui um sampler falso responde no lugar do modelo: o teste confere o prompt enviado e o tratamento da resposta.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__prompts = [];
    (window as any).claude = {
      use: async () => async (input: any, opts: any) => {
        const text0 = typeof input === 'string' ? input : input.map((m: any) => m.content).join('\n');
        (window as any).__prompts.push(text0);
        const text = text0.includes('<saida versao="v1">')
          ? '<raciocinio versao="v1">ok</raciocinio><veredito versao="v1">aprova</veredito><raciocinio versao="v2">categoria errada</raciocinio><veredito versao="v2">reprova</veredito>'
          : 'Resposta de teste [Política de reembolso]';
        opts?.onText?.({ text });
        return { text };
      },
    };
  });
});

test('fora do visualizador do Claude, nada de botão ao vivo', async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto('#/busca-hibrida/1');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.lab-loading')).toHaveCount(0);
  await expect(page.getByText('Claude ao vivo')).toHaveCount(0);
  await page.close();
});

test('RAG ao vivo: o Claude recebe só os k primeiros trechos recuperados', async ({ page }) => {
  const errors = watchErrors(page);
  await openStep(page, 'busca-hibrida', 1);
  await page.getByRole('button', { name: /responder com o Claude usando os 1 primeiros trechos/ }).click();
  await expect(page.locator('.live .out')).toContainText('Resposta de teste');
  const prompt = (await page.evaluate(() => (window as any).__prompts))[0] as string;
  expect(prompt.match(/<documento /g)).toHaveLength(1);
  expect(prompt).toContain('Pergunta:');
  expect(errors).toEqual([]);
});

test('juiz ao vivo: os vereditos são lidos da resposta', async ({ page }) => {
  await openStep(page, 'evals', 1);
  await page.locator('.tbl tbody tr').nth(6).click();
  await page.getByRole('button', { name: /julgar v1 e v2 deste caso com o Claude/ }).click();
  await expect(page.getByText('Vereditos lidos da resposta: v1 aprova · v2 reprova')).toBeVisible();
  const prompt = (await page.evaluate(() => (window as any).__prompts))[0] as string;
  expect(prompt).toContain('Ativei 2FA e perdi o celular');
});
