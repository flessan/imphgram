import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function login(page) {
  await page.addInitScript(() => localStorage.setItem('anonimbuz_onboarded', 'true'));
  await page.route('https://telestorage.pages.dev/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#edbf76"/><text x="400" y="310" text-anchor="middle" font-family="sans-serif" font-size="32" fill="#282219">Media uji</text></svg>' }));
  await page.goto('/login');
  await page.getByLabel('Username').fill('ana');
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('tab', { name: 'Terbaru' })).toBeVisible();
}

test('login reaches the feed and renders real API posts without emoji icons', async ({ page }) => {
  await login(page);
  await expect(page.getByText('Halo dunia! Ini postingan pertama.')).toBeVisible();
  const emojiIcons = await page.locator('button, a, [role="tab"]').evaluateAll((nodes) => nodes.filter((node) => /[\u{1F300}-\u{1FAFF}]/u.test(node.textContent || '') && !node.closest('.post-content')).length);
  expect(emojiIcons).toBe(0);
  expect(await page.locator('svg.ui-icon').count()).toBeGreaterThan(5);
});

test('reaction picker uses custom artwork and updates the reaction count', async ({ page }) => {
  await login(page);
  const card = page.locator('.post-card').first();
  await card.getByRole('button', { name: /Pilih jenis reaksi/ }).click();
  const picker = page.getByRole('menu', { name: 'Pilih reaksi' });
  await expect(picker).toBeVisible();
  await expect(picker.locator('img').first()).toBeVisible();
  expect(await picker.locator('img').first().evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  const before = await card.locator('.post-action-count').first().textContent();
  await picker.getByRole('menuitem', { name: /Suka/ }).click();
  await expect(picker).toBeHidden();
  await expect(card.locator('.post-action-count').first()).not.toHaveText(before || '');
});

test('composer restores a local draft and keeps destructive discard behind a dialog', async ({ page }) => {
  await login(page);
  await page.locator('.create-post-bar-action').click();
  const dialog = page.getByRole('dialog', { name: /Mulai diskusi/ });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Isi postingan').fill('Draft uji yang harus tetap aman.');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Tulis postingan', exact: true }).first().click();
  await expect(dialog.getByLabel('Isi postingan')).toHaveValue('Draft uji yang harus tetap aman.');
  await dialog.getByRole('button', { name: 'Buang draft' }).click();
  const confirm = page.getByRole('dialog', { name: 'Buang draft ini?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Buang draft' }).click();
  await expect(dialog.getByLabel('Isi postingan')).toHaveValue('');
});

test('settings deep links and keyboard tabs stay in sync', async ({ page }) => {
  await login(page);
  await page.goto('/settings?tab=privacy');
  const privacy = page.getByRole('tab', { name: 'Privasi' });
  await expect(privacy).toHaveAttribute('aria-selected', 'true');
  await privacy.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Tampilan' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/tab=appearance/);

  await page.goto('/settings?tab=media');
  await expect(page.locator('.migration-panel')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Mulai migrasi/ })).toHaveCount(0);
});

test('mobile navigation and composer remain reachable without horizontal overflow', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only navigation');
  await login(page);

  const nav = page.locator('.mobile-primary-nav');
  await expect(nav).toBeVisible();
  for (const label of ['Diskusi', 'Berkas', 'Komunitas']) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }

  const navMetrics = await nav.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      position: getComputedStyle(element).position,
      height: rect.height,
      bottomGap: window.innerHeight - rect.bottom,
      links: [...element.querySelectorAll('a')].map((link) => {
        const box = link.getBoundingClientRect();
        return { width: box.width, height: box.height };
      }),
    };
  });
  expect(navMetrics.position).toBe('fixed');
  expect(navMetrics.height).toBeGreaterThanOrEqual(54);
  expect(navMetrics.bottomGap).toBeGreaterThanOrEqual(0);
  expect(navMetrics.links.every((link) => link.width >= 44 && link.height >= 44)).toBe(true);

  const appBodyGap = await page.locator('.imphgram-app-body').evaluate((element) => (
    Number.parseFloat(getComputedStyle(element).paddingTop)
  ));
  expect(appBodyGap).toBeLessThanOrEqual(20);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await nav.getByRole('link', { name: 'Komunitas' }).click();
  await expect(page).toHaveURL(/explore/);
  await expect(nav.getByRole('link', { name: 'Komunitas' })).toHaveAttribute('aria-current', 'page');

  await page.goto('/');
  await page.locator('.create-post-bar-action').click();
  await expect(page.getByRole('dialog', { name: /Mulai diskusi/ })).toBeVisible();
  await page.keyboard.press('Escape');
});

test('core surfaces have no serious accessibility violations', async ({ page }) => {
  // Audit the settled UI, not mid-flight entrance animation frames.
  await page.addInitScript(() => localStorage.setItem('anmbz_playground', JSON.stringify({ motion: 'off' })));
  for (const path of ['/login', '/', '/settings?tab=appearance']) {
    if (path !== '/login') await login(page);
    await page.goto(path);
    await page.waitForTimeout(350);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.html) })), null, 2)).toEqual([]);
  }
});

test('playground customizes corners, density, motion and paper locally', async ({ page }) => {
  await login(page);
  await page.keyboard.press('Control+Shift+P');
  const dialog = page.getByRole('dialog', { name: /Playground tampilan/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('radio', { name: 'Bulat' }).click();
  await dialog.getByRole('radio', { name: 'Ringkas' }).click();
  await dialog.getByRole('radio', { name: 'Titik' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-corners', 'round');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.locator('html')).toHaveAttribute('data-paper', 'dotted');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('anmbz_playground')));
  expect(stored.corners).toBe('round');
  await dialog.getByRole('button', { name: 'Selesai' }).click();
  await expect(dialog).toBeHidden();
});

test('profile follower/following counts match their lists', async ({ page }) => {
  await login(page);
  await page.goto('/u/ana');
  const followersLink = page.getByRole('link', { name: /^2 pengikut$/ });
  const followingLink = page.getByRole('link', { name: /^0 mengikuti$/ });
  await expect(followersLink).toBeVisible();
  await expect(followingLink).toBeVisible();

  await followersLink.click();
  await expect(page).toHaveURL(/\/u\/ana\/followers/);
  await expect(page.locator('.follow-list-item')).toHaveCount(2);
  await expect(page.locator('.follow-list')).toContainText('@budi');
  await expect(page.locator('.follow-list')).toContainText('@moderator');

  await page.goto('/u/ana');
  await expect(followingLink).toBeVisible();
  await followingLink.click();
  await expect(page).toHaveURL(/\/u\/ana\/following/);
  await expect(page.locator('.empty-state')).toBeVisible();
  await expect(page.locator('.follow-list-item')).toHaveCount(0);
});

test('mobile surfaces stay within the viewport at 390px and 320px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only viewport audit');
  await login(page);
  const routes = ['/', '/explore', '/files', '/trending', '/tags', '/notifications', '/bookmarks', '/drafts', '/u/ana', '/u/ana/followers', '/u/ana/following', '/p/p_hello', '/settings?tab=profile', '/settings?tab=media', '/settings?tab=privacy', '/settings?tab=appearance', '/settings?tab=account', '/about'];
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of routes) {
      await page.goto(path);
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} @ ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});

test('defaults to a light blue interface and supports theme modes', async ({ page }) => {
  await login(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const primary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim().toLowerCase());
  expect(primary).toBe('#0054d1');

  await page.keyboard.press('Control+Shift+P');
  const dialog = page.getByRole('dialog', { name: /Playground tampilan/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('radio', { name: 'Gelap', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await dialog.getByRole('radio', { name: 'Sistem', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
  await dialog.getByRole('radio', { name: 'Terang', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await dialog.getByRole('button', { name: 'Selesai' }).click();
  await expect(dialog).toBeHidden();
});
