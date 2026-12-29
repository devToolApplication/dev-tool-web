import { expect, test, type Page } from '@playwright/test';

const FLOW_URL = '/workflow/flows/translation.chapter?dangerously-skip-permissions';
const DRAFT_KEY = 'workflow-demo-draft:translation.chapter';

async function openFlowEditor(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.addInitScript((storageKey) => {
    const cleanupKey = `${storageKey}:cleaned`;
    if (sessionStorage.getItem(cleanupKey) !== 'true') {
      localStorage.removeItem(storageKey);
      sessionStorage.setItem(cleanupKey, 'true');
    }
  }, DRAFT_KEY);
  await page.goto(FLOW_URL);
  await expect(page.getByText(/Sơ đồ chạy được/)).toBeVisible();
  await expect(page.locator('[data-element-id="qa"]')).toBeVisible();
}

test('workflow flow editor · desktop draft persists native BPMN edits and publish stays locked', async ({
  page,
}) => {
  await openFlowEditor(page, 1440, 900);

  const publish = page.getByRole('button', { name: 'Phát hành' });
  await expect(publish).toBeDisabled();
  await page.locator('[data-element-id="translate"]').click();
  const properties = page.locator('.app-bpmn-editor__properties');
  await expect(properties).toContainText('AI');
  await expect(properties.locator('.bio-properties-panel')).toBeVisible();

  // AI Task không có nhóm General: đổi tên ngay trên sơ đồ.
  await page.locator('[data-element-id="translate"]').dblclick();
  await page.locator('.djs-direct-editing-content').fill('Dịch lại');
  await page.locator('[data-element-id="qa"]').click();
  await expect(
    page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Dịch lại' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY))
    .not.toBeNull();
  const storedDraft = await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY);
  expect((JSON.parse(storedDraft ?? '{}') as { readonly xml?: string }).xml).toContain(
    'name="Dịch lại"',
  );
  await expect(publish).toBeDisabled();

  await page.reload();
  await expect(
    page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Dịch lại' }),
  ).toBeVisible();
  await expect(page.getByText('Có nháp')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Phát hành' })).toBeDisabled();

  await page.getByRole('button', { name: 'Bỏ nháp' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bỏ nháp', exact: true }).click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBeNull();
  await expect(
    page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Dịch lại' }),
  ).toHaveCount(0);
  await expect(publish).toBeDisabled();
});

test.describe('workflow flow editor · mobile', () => {
  test.use({ hasTouch: true });

  test('has no horizontal page overflow or edit controls at 360px', async ({ page }) => {
    await openFlowEditor(page, 360, 800);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(page.getByRole('button', { name: 'Hoàn tác' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Bỏ nháp' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Lưu nháp' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Phát hành' })).toHaveCount(0);

    await page.locator('[data-element-id="translate"]').tap();
    const prompts = page.getByRole('dialog', { name: 'Prompt của khối đang chọn' });
    await expect(prompts).toBeVisible();
    await prompts.getByRole('button', { name: 'Chỉ dẫn dịch chung' }).click();

    const prompt = page.getByRole('dialog', { name: 'Chỉnh sửa prompt' });
    await expect(prompt).toBeVisible();
    await expect(prompt.getByRole('textbox', { name: 'Prompt' })).toHaveValue(
      /Translate the provided segments faithfully\./,
    );
    await expect(prompt.getByRole('textbox', { name: 'Prompt' })).toHaveJSProperty(
      'readOnly',
      true,
    );
    await expect(prompt.getByRole('button', { name: 'Lưu prompt' })).toBeDisabled();
  });
});

test('workflow flow editor · tablet hosts BPMN properties in a drawer', async ({ page }) => {
  await openFlowEditor(page, 1024, 900);

  await page.locator('[data-element-id="translate"]').click();
  const properties = page.getByRole('dialog', { name: 'Thuộc tính sơ đồ' });
  await expect(properties).toBeVisible();
  await expect(
    properties.locator('.app-bpmn-editor__properties .bio-properties-panel'),
  ).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(properties).toBeVisible();
  await expect(
    properties.locator('.app-bpmn-editor__properties .bio-properties-panel'),
  ).toBeVisible();
});
