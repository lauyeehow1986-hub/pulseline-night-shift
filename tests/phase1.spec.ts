import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('running desk renders 4 bays, canvases, default captions, senior 18px mode, zero overflow, and zero critical axe violations', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/');
  await page.getByTestId('start-muted-btn').click();

  for (let i = 0; i < 4; i += 1) {
    await expect(page.getByTestId(`bay-card-${i}`)).toBeVisible();
  }
  await expect(page.locator('canvas')).toHaveCount(4);
  await expect(page.getByTestId('caption-feed')).toBeVisible();

  // Verify Music toggle control works
  const musicBtn = page.getByTestId('music-toggle-btn');
  await expect(musicBtn).toContainText('Music: ON');
  await musicBtn.click();
  await expect(musicBtn).toContainText('Music: OFF');
  await musicBtn.click();
  await expect(musicBtn).toContainText('Music: ON');

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  // Verify all buttons meet >= 48px touch target
  const minBtnHeight = await page.evaluate(() => {
    const heights = Array.from(document.querySelectorAll('button')).map(
      (btn) => btn.getBoundingClientRect().height,
    );
    return Math.min(...heights);
  });
  expect(minBtnHeight).toBeGreaterThanOrEqual(48);

  // Toggle Senior Large Print & Calm Mode -> root font size >= 18px
  await page.getByTestId('senior-calm-btn').click();
  const rootFontPx = await page.evaluate(() =>
    parseFloat(window.getComputedStyle(document.documentElement).fontSize),
  );
  expect(rootFontPx).toBeGreaterThanOrEqual(18);

  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('bedside sensor inspector modal, IVR bypass, protocol binder tabs, tube purge, and debrief pass WCAG audit', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-muted-btn').click();

  // Open Bedside Sensor Inspector modal & verify accessible dialog + SVG diagram
  await page.getByTestId('inspect-bay-0').click();
  const modal = page.getByTestId('bedside-inspector-modal');
  await expect(modal).toBeVisible();
  await expect(modal.getByRole('img', { name: /Bedside sensor diagram/i })).toBeVisible();

  const modalAxe = await new AxeBuilder({ page }).analyze();
  const modalSevere = modalAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(modalSevere).toEqual([]);

  await page.getByTestId('close-inspector-btn').click();
  await expect(modal).toBeHidden();

  await page.getByTestId('toggle-binder-btn').click();
  await expect(page.getByTestId('protocol-binder')).toBeVisible();
  await page.getByRole('tab', { name: 'Waveform Triage' }).click();
  await expect(page.getByText(/ECG Lead Off/i)).toBeVisible();

  // Dial 4911 + #995* override
  for (const id of ['4', '9', '1', '1', 'hash', '9', '9', '5', 'star']) {
    await page.getByTestId(`dtmf-${id}`).click();
  }
  await expect(page.getByTestId('ivr-lcd')).toContainText(/Override accepted/i);
  await expect(page.getByTestId('desk-stamp-toast')).toContainText(/ESCALATION LOCKED/i);

  await page.getByTestId('purge-tube-btn').click();
  await page.getByTestId('end-shift-btn').click();

  await expect(page.getByTestId('debrief-screen')).toBeVisible();
  await expect(page.getByText(/Why Clinic Queues Suddenly Slow Down/i)).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);
});

test('Workbox PWA serves complete shift offline (offline: true)', async ({ page, context }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/');
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  expect(swReady).toBe(true);

  await page.reload();
  const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  expect(hasController).toBe(true);

  await context.setOffline(true);
  await page.reload();

  await expect(page.locator('h1')).toContainText('PULSELINE: NIGHT SHIFT');
  await page.getByTestId('start-muted-btn').click();
  await expect(page.getByTestId('bay-card-0')).toBeVisible();
  await expect(page.getByTestId('caption-feed')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
