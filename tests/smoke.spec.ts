import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('starter waiting-room shell renders cleanly with >=48px touch targets and zero critical/serious WCAG violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('PULSELINE: NIGHT SHIFT');
  await expect(page.getByText(/not a medical device/i)).toBeVisible();

  const startMuted = page.getByTestId('start-muted-btn');
  const startSound = page.getByTestId('start-sound-btn');
  await expect(startMuted).toBeVisible();
  await expect(startSound).toBeVisible();

  const mutedBox = await startMuted.boundingBox();
  const soundBox = await startSound.boundingBox();
  expect(mutedBox?.height ?? 0).toBeGreaterThanOrEqual(48);
  expect(soundBox?.height ?? 0).toBeGreaterThanOrEqual(48);

  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);
});
