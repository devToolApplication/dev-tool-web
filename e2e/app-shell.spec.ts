import { expect, test } from '@playwright/test';

const URL = '/?dangerously-skip-permissions';

test('desktop: / chuyển tới setups, có rail, nhóm menu, đổi theme', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL);
  await expect(page).toHaveURL(/\/trade-bot\/setups/);
  await expect(page.getByRole('link', { name: 'Trade Bot' }).first()).toBeVisible();
  await page.getByText('Tối', { exact: true }).click();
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
