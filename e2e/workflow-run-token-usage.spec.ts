import { expect, test } from '@playwright/test';

const workflowApi = 'http://localhost:31001/ai-agent-mcrs/v1/admin/workflow-runs/run-1/timeline';
const workflowTaskApi =
  'http://localhost:31001/ai-agent-mcrs/v1/admin/workflow-runs/run-1/tasks/task-1';
const envelope = (data: unknown) => ({ traceId: 'token-usage-e2e', path: '/', status: 200, data });
const timeline = {
  run: {
    runId: 'run-1',
    flowKey: 'translation.chapter',
    businessKey: 'novel-1/chapter-1',
    version: 1,
    status: 'DONE',
    reason: 'COMPLETED',
    createdAt: '2026-12-30T10:00:00Z',
    finishedAt: '2026-12-30T10:00:41Z',
    waitingReason: null,
    waitingUntil: null,
  },
  xml: '<definitions />',
  steps: [
    {
      nodeId: 'translate',
      name: 'Đọc và tìm lỗi',
      kind: 'TASK',
      block: 'translate',
      state: 'DONE',
      startedAt: '2026-12-30T10:00:00Z',
      endedAt: '2026-12-30T10:00:41Z',
      round: 1,
      outcome: 'success',
      notes: [{ taskId: 'task-1', attempt: 1, model: 'gpt-6-luna', status: 'COMPLETED' }],
      aiCalls: [
        {
          taskId: 'task-1',
          attempt: 1,
          model: 'gpt-6-luna',
          status: 'COMPLETED',
          usage: { inputTokens: 12940, outputTokens: 1880, cachedInputTokens: 8192 },
        },
      ],
    },
  ],
};
const task = {
  taskId: 'task-1',
  status: 'COMPLETED',
  errorCode: null,
  errorMessage: null,
  provider: 'provider-a',
  model: 'gpt-6-luna',
  createdAt: '2026-12-30T10:00:00Z',
  startedAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:00:41Z',
  prompt: null,
  outputSchema: null,
  result: { answer: 'done' },
  rawText: null,
  usage: { inputTokens: 12940, outputTokens: 1880, cachedInputTokens: 8192 },
};

test('UT-09 AC-06 keeps run tokens visible without horizontal overflow at 375px', async ({
  page,
}) => {
  await page.route(workflowApi, (route) => route.fulfill({ json: envelope(timeline) }));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/workflow/runs/run-1?dangerously-skip-permissions');

  const step = page.getByRole('button', { name: /Đọc và tìm lỗi/ });
  await expect(step).toBeVisible();
  await expect(step).toContainText('14.820');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const positions = await step.evaluate((button) => {
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    let nameRight = 0;
    let tokenLeft = 0;
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent?.trim() ?? '';
      const parent = walker.currentNode.parentElement;
      if (!parent) continue;
      if (text.includes('Đọc và tìm lỗi')) nameRight = parent.getBoundingClientRect().right;
      if (text.includes('14.820')) tokenLeft = parent.getBoundingClientRect().left;
    }
    return { nameRight, tokenLeft };
  });
  expect(positions.tokenLeft).toBeGreaterThanOrEqual(positions.nameRight);

  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('shows AI call token labels on mobile and four usage metrics in one desktop row', async ({
  page,
}) => {
  await page.route(workflowApi, (route) => route.fulfill({ json: envelope(timeline) }));
  await page.route(workflowTaskApi, (route) => route.fulfill({ json: envelope(task) }));

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/workflow/runs/run-1?dangerously-skip-permissions');
  const step = page.getByRole('button', { name: /Đọc và tìm lỗi/ });
  await step.click();

  const aiCalls = page.locator('.wf-run-step__ai-calls');
  const labeledValues = [
    ['Model', 'gpt-6-luna'],
    ['Token vào', '12.940'],
    ['Đọc từ cache', '8.192'],
    ['Token ra', '1.880'],
  ];
  for (const [label, value] of labeledValues) {
    const cell = aiCalls.locator(`[data-label="${label}"]`).filter({ hasText: value });
    await expect(cell).toBeVisible();
    await expect
      .poll(() => cell.evaluate((element) => getComputedStyle(element, '::before').content))
      .toBe(`"${label}"`);
  }

  await page.getByRole('button', { name: 'Xem kết quả' }).click();
  const metrics = page.locator('.wf-ai-result__usage .key-value-list__item');
  await expect(metrics).toHaveCount(4);
  const mobilePositions = await metrics.evaluateAll((items) =>
    items.map((item) => {
      const { x, y } = item.getBoundingClientRect();
      return { x, y };
    }),
  );
  expect(new Set(mobilePositions.map(({ y }) => y)).size).toBe(2);
  expect(new Set(mobilePositions.map(({ x }) => x)).size).toBe(2);

  await page.setViewportSize({ width: 1440, height: 900 });
  const desktopPositions = await metrics.evaluateAll((items) =>
    items.map((item) => {
      const { x, y } = item.getBoundingClientRect();
      return { x, y };
    }),
  );
  expect(new Set(desktopPositions.map(({ y }) => y)).size).toBe(1);
  expect(new Set(desktopPositions.map(({ x }) => x)).size).toBe(4);
});
