import { expect, test } from '@playwright/test';
import { LESSONS, stepLab } from '../src/course/course';
import { expectSolved, goal, openStep, setRange, watchErrors } from './helpers';

/**
 * Desafios resolvidos pela interface, como um aluno faria. Os testes de unidade já garantem que cada desafio
 * tem solução no estado do laboratório; aqui a pergunta é se dá para chegar nesse estado clicando.
 */

// Todos os quizzes: responder cada pergunta com a opção certa resolve o desafio.
for (const lesson of LESSONS) {
  lesson.steps.forEach((step, i) => {
    const lab = stepLab(lesson, step);
    if (!step.check || lab?.kind !== 'quiz') return;
    test(`quiz ${lesson.id}/${i + 1}`, async ({ page }) => {
      const errors = watchErrors(page);
      await openStep(page, lesson.id, i + 1);
      await expect(goal(page)).not.toHaveClass(/solved/);
      const qs = lab.params!.questions as { answer: number }[];
      for (let q = 0; q < qs.length; q++) await page.locator('.quiz-q').nth(q).locator('.quiz-opts button').nth(qs[q].answer).click();
      await expectSolved(page);
      expect(errors).toEqual([]);
    });
  });
}

test('quiz: errar não resolve', async ({ page }) => {
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.check && stepLab(l, s)?.kind === 'quiz'))!;
  const i = lesson.steps.findIndex((s) => s.check && stepLab(lesson, s)?.kind === 'quiz');
  const qs = stepLab(lesson, lesson.steps[i])!.params!.questions as { answer: number }[];
  await openStep(page, lesson.id, i + 1);
  await page.locator('.quiz-q').first().locator('.quiz-opts button').nth(qs[0].answer === 0 ? 1 : 0).click();
  for (let q = 1; q < qs.length; q++) await page.locator('.quiz-q').nth(q).locator('.quiz-opts button').nth(qs[q].answer).click();
  await expect(goal(page)).not.toHaveClass(/solved/);
});

test('terminal do Claude Code: comandos de sessão', async ({ page }) => {
  const errors = watchErrors(page);
  await openStep(page, 'claude-code-terminal', 3);
  const input = page.locator('.cc-input input');
  for (const cmd of ['claude -c', 'claude -r auth-refactor', 'claude -p "explique"', 'claude --add-dir ../lib', 'claude --worktree feature-auth']) {
    await input.fill(cmd);
    await input.press('Enter');
  }
  await expectSolved(page);
  expect(errors).toEqual([]);
});

test('terminal do Claude Code: contexto e atalhos', async ({ page }) => {
  await openStep(page, 'claude-code-terminal', 4);
  const input = page.locator('.cc-input input');
  const tasks: [string, string][] = [
    ['Liberar contexto', '/compact'], ['conversa nova', '/clear'], ['ocupando a janela', '/context'], ['custo da sessão', '/cost'],
    ['Desfazer as edições', 'Esc Esc'], ['CLAUDE.md inicial', '/init'], ['Rodar npm test', '! npm test'], ['plan mode', 'Shift+Tab'],
    ['Mencionar o arquivo', '@src/app.ts'], ['Interromper o Claude', 'Esc'], ['Procurar no histórico', 'Ctrl+R'], ['Quebrar a linha', '\\ + Enter'],
  ];
  await input.fill('/clea');
  await input.press('Enter');
  await expect(page.locator('.cc-log .bad')).toHaveCount(1);
  for (const [task, cmd] of tasks) {
    await page.locator('.cc-task', { hasText: task }).click();
    await input.fill(cmd);
    await input.press('Enter');
  }
  await expectSolved(page);
});

test('cache de prompt: trocar de modelo derruba o cache', async ({ page }) => {
  await openStep(page, 'claude-code-custo', 4);
  await page.getByRole('button', { name: 'trocar de modelo (/model)' }).click();
  await expectSolved(page);
});

test('cache de prompt: uma sessão sem reconstrução', async ({ page }) => {
  await openStep(page, 'claude-code-custo', 5);
  await page.getByRole('button', { name: 'nova sessão' }).click();
  for (const n of ['mandar uma mensagem', 'editar o CLAUDE.md', 'trocar o modo (Shift+Tab)', 'invocar uma skill', 'conectar um servidor MCP', 'mandar uma mensagem', '/compact', 'mandar uma mensagem'])
    await page.getByRole('button', { name: n, exact: true }).click();
  await expectSolved(page);
});

test('qual extensão usar', async ({ page }) => {
  await openStep(page, 'claude-code-extensoes', 1);
  const answers = ['claudemd', 'style', 'skill', 'skill', 'mcp', 'lsp', 'subagent', 'hook', 'plugin'];
  const selects = page.locator('.ext-row select');
  for (let i = 0; i < answers.length; i++) await selects.nth(i).selectOption(answers[i]);
  await page.getByRole('button', { name: 'conferir' }).click();
  await expectSolved(page);
});

test('busca vetorial aproximada', async ({ page }) => {
  await openStep(page, 'bancos-vetoriais', 2);
  await expect(goal(page)).not.toHaveClass(/solved/);
  await setRange(page, 0, 3);
  await setRange(page, 1, 16);
  await expectSolved(page);
});

test('tokens de imagem', async ({ page }) => {
  await openStep(page, 'multimodal', 1);
  await setRange(page, 0, 50);
  await expectSolved(page);
});

test('modelo aberto quantizado', async ({ page }) => {
  await openStep(page, 'modelos-abertos', 2);
  await page.getByRole('button', { name: '8B', exact: true }).click();
  await page.getByRole('button', { name: '4 bits', exact: true }).click();
  await expectSolved(page);
});

test('o progresso fica salvo depois de recarregar', async ({ page }) => {
  await openStep(page, 'claude-code-custo', 4);
  await page.getByRole('button', { name: 'trocar de modelo (/model)' }).click();
  await expectSolved(page);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.lab-loading')).toHaveCount(0);
  await expectSolved(page);
});

// ---------------------------------------------------------------- trilha .NET: pipeline de IChatClient

test('IChatClient: sem camadas o pedido de função volta; com UseFunctionInvocation a ferramenta roda', async ({ page }) => {
  const errors = watchErrors(page);
  await openStep(page, 'net-ichatclient', 3);
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expect(page.locator('.meai-trace')).toContainText('pedido de função que ninguém executou');
  await expect(goal(page)).not.toHaveClass(/solved/);
  await page.getByRole('button', { name: '+ .UseFunctionInvocation()' }).click();
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expectSolved(page);
  expect(errors).toEqual([]);
});

test('IChatClient: telemetria por dentro do laço vê cada ida ao modelo', async ({ page }) => {
  await openStep(page, 'net-ichatclient', 4);
  await page.getByRole('button', { name: '+ .UseOpenTelemetry()' }).click();
  await page.getByRole('button', { name: '+ .UseFunctionInvocation()' }).click();
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expect(goal(page)).not.toHaveClass(/solved/);
  await page.getByRole('button', { name: 'subir .UseFunctionInvocation()' }).click();
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expectSolved(page);
});

test('IChatClient: cache por fora do laço responde a pergunta repetida', async ({ page }) => {
  await openStep(page, 'net-ichatclient', 5);
  await page.getByRole('button', { name: '+ .UseDistributedCache(cache)' }).click();
  await page.getByRole('button', { name: '+ .UseFunctionInvocation()' }).click();
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expect(goal(page)).not.toHaveClass(/solved/);
  await page.getByRole('button', { name: 'enviar a mesma pergunta de novo' }).click();
  await expectSolved(page);
});

test('Agent Framework: aprovar a ferramenta leva à resposta', async ({ page }) => {
  await openStep(page, 'net-agentes', 3);
  await page.locator('label.check', { hasText: 'ferramenta exige aprovação' }).click();
  await page.getByRole('button', { name: 'enviar a pergunta' }).click();
  await expect(goal(page)).not.toHaveClass(/solved/);
  await page.getByRole('button', { name: 'aprovar' }).click();
  await expectSolved(page);
});
