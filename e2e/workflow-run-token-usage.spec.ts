import { expect, test } from '@playwright/test';

const workflowApi = 'http://localhost:31001/ai-agent-mcrs/v1/admin/workflow-runs/run-1/timeline';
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
