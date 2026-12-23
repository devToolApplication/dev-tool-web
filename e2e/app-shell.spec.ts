import { expect, test } from '@playwright/test';

const URL = '/?dangerously-skip-permissions';

test('desktop: / chuyển tới setups, menu một cột theo module, đổi theme trong menu tài khoản', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL);
  await expect(page).toHaveURL(/\/trade-bot\/setups/);
  const menu = page.getByRole('navigation', { name: 'Module' });
  await expect(menu.getByRole('button', { name: 'Trade Bot' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(menu.getByRole('link', { name: 'Setup' })).toBeVisible();
  await page.getByLabel('Menu tài khoản').click();
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('mobile: menu mở bằng drawer, Esc đóng, không cuộn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(URL);
  const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await noHScroll()).toBe(true);
  await page.getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await noHScroll()).toBe(true);
});
