import { expect, test, type Page } from '@playwright/test';

const FLOW_URL = '/workflow/flows/translation.chapter?dangerously-skip-permissions';
const DRAFT_KEY = 'workflow-demo-draft:translation.chapter';
const ROUTE_LABEL = /^Nếu “.+” → chuyển sang$/;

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

test('workflow flow editor · desktop editing, draft persistence, and locked publish', async ({ page }) => {
  await openFlowEditor(page, 1440, 900);

  const publish = page.getByRole('button', { name: 'Phát hành' });
  await expect(publish).toBeDisabled();

  await page.locator('[data-element-id="qa"]').click();
  await expect(page.getByRole('button', { name: ROUTE_LABEL })).toHaveCount(4);
  await page.getByRole('button', { name: 'Giảm số lượt sửa' }).click();
  await expect(page.getByText('Quá 4 lượt', { exact: true })).toBeVisible();

  const overRoute = page.getByRole('button', { name: /Quá lượt sửa.*chuyển sang/ });
  await overRoute.click();
  await overRoute.locator('xpath=..').getByRole('button', { name: 'Ghi ngữ cảnh', exact: true }).click();
  await expect(page.getByText('Chưa phát hành được', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.getByText(/Sơ đồ chạy được/)).toBeVisible();

  // Sợi dây nằm ngang cao 0px nên dragTo coi là không nhìn thấy: kéo bằng chuột, đi từng bước như người thật.
  const source = await page.getByRole('button', { name: 'Chờ người duyệt', exact: true }).boundingBox();
  const wire = await page.locator('[data-element-id="f5"]').evaluate((element) => {
    const box = element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  });
  expect(source).not.toBeNull();
  await page.mouse.move((source?.x ?? 0) + (source?.width ?? 0) / 2, (source?.y ?? 0) + (source?.height ?? 0) / 2);
  await page.mouse.down();
  await page.mouse.move(wire.x, wire.y, { steps: 20 });
  await expect(async () => {
    await page.mouse.move(wire.x, wire.y - 80, { steps: 3 });
    await page.mouse.move(wire.x, wire.y, { steps: 3 });
    await expect(page.locator('.djs-connection[data-element-id="f5"]')).toHaveClass(/new-parent/);
  }).toPass();
  await page.mouse.up();
  // Vừa thả, bpmn.js mở ô sửa tên ngay trên khối nên nhãn SVG đang ẩn.
  await expect(page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Chờ người duyệt' })).toHaveCount(1);

  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).not.toBeNull();
  const storedDraft = await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY);
  const storedXml = (JSON.parse(storedDraft ?? '{}') as { readonly xml?: string }).xml ?? '';
  const insertedFlow = storedXml.match(/<bpmn:sequenceFlow\b[^>]*\bid="f5"[^>]*>/)?.[0];
  expect(insertedFlow).toMatch(/\btargetRef="Activity_[^"]+"/);
  await page.reload();
  await expect(page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Chờ người duyệt' })).toBeVisible();
  await expect(page.getByText('Có nháp')).toBeVisible();

  await page.getByRole('button', { name: 'Bỏ nháp' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bỏ nháp', exact: true }).click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBeNull();
  await expect(page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Chờ người duyệt' })).toHaveCount(0);
  await expect(page.getByText(/Sơ đồ chạy được/)).toBeVisible();
  await expect(publish).toBeDisabled();
});

test('workflow flow editor · keyboard palette creation reports a problem', async ({ page }) => {
  await openFlowEditor(page, 1440, 900);

  const block = page.getByRole('button', { name: 'Chờ người duyệt', exact: true });
  await block.focus();
  await block.press('Enter');

  await expect(page.locator('app-bpmn-editor .djs-label').filter({ hasText: 'Chờ người duyệt' })).toBeVisible();
  await expect(page.getByText('Chưa phát hành được', { exact: true })).toBeVisible();
});

test.describe('workflow flow editor · mobile', () => {
  test.use({ hasTouch: true });

  test('has no horizontal page overflow or edit controls', async ({ page }) => {
    await openFlowEditor(page, 375, 800);

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByText('Khối có sẵn')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Mở danh sách khối' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hoàn tác' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Bỏ nháp' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Lưu nháp' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Phát hành' })).toHaveCount(0);

    await page.locator('[data-element-id="translate"]').tap();
    const inspector = page.getByRole('dialog', { name: 'Thông tin khối' });
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('Dịch chương');
  });
});

test('workflow flow editor · tablet opens the block list drawer', async ({ page }) => {
  await openFlowEditor(page, 1024, 900);

  await page.getByRole('button', { name: 'Mở danh sách khối' }).click();
  const palette = page.getByRole('dialog', { name: 'Khối có sẵn' });
  await expect(palette).toBeVisible();
  await expect(palette.getByRole('button', { name: 'Chờ người duyệt', exact: true })).toBeVisible();
});
