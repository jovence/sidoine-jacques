import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) page.errors.push(m.text()); });
  // The site is tested alone. tests/full.spec.js tests it with the real server.
  page.sent = [];
  await page.route('**/api/**', (route) => { const r = route.request(); page.sent.push(r); return route.fulfill({ json: r.method() === 'GET' ? [] : { ok: true, id: '1', name: 'Paul', message: 'Bravo', reactions: {} } }); });
  await page.goto('/');
  await page.locator('.cover button').click();
  await expect(page.locator('.cover')).toHaveCount(0);
});

test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('shows the couple and the date, with no sideways scroll', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Sidoine Vania et Jacques Romuald');
  await expect(page.locator('.hero-date')).toContainText('15 & 16');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('every photo and the melody load', async ({ page, request }) => {
  const files = await page.evaluate(() => [...document.querySelectorAll('img, audio')].map((e) => e.src));
  expect(files.length).toBeGreaterThan(8);
  for (const f of new Set(files)) expect((await request.get(f)).status(), f).toBe(200);
});

test('the reply form refuses gaps, then accepts an answer', async ({ page }) => {
  await page.locator('.panel button[type=submit], .panel .wide').click();
  await expect(page.locator('.panel .err')).toHaveCount(3);
  await page.fill('#r-name', 'Marie Ngono');
  await page.fill('#r-tel', '699 12 34 56');
  await page.check('#r-yes');
  await expect(page.locator('.panel input[type=checkbox]')).toHaveCount(0);
  await expect(page.locator('.panel .wide')).toHaveText('Demander mon invitation');
  await page.locator('.panel .wide').click();
  await expect(page.locator('.done')).toContainText('Demande transmise, Marie');
  await expect(page.locator('.done')).toContainText('vous répondront sur WhatsApp');
  await expect(page.locator('.done li')).toHaveText('1');
});

test('the gallery viewer opens, moves and closes', async ({ page }) => {
  await page.locator('.shot').first().click();
  const box = page.locator('.light-box');
  await expect(box).toContainText('1 / 8');
  await page.keyboard.press('ArrowRight');
  await expect(box).toContainText('2 / 8');
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
});

test('switches to English', async ({ page }) => {
  await page.locator('.lang').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#rsvp h2')).toHaveAccessibleName('Will you join us?');
});

test('the programme gives each place, its hour and a route', async ({ page }) => {
  const cards = page.locator('#programme .card');
  await expect(cards).toHaveCount(4);
  for (const [i, words] of [['À partir de 14h', 'Grand-Zambi'], ['9h', 'Mairie de Kribi 2e'], ['13h', 'Saint-Joseph'], ['20h', 'Salle des fêtes']].entries()) {
    for (const w of words) await expect(cards.nth(i)).toContainText(w);
    await expect(cards.nth(i).locator('a').first()).toHaveAttribute('href', /destination=\d/);
  }
});

test('each place is marked on its own map without a click', async ({ page }) => {
  await expect(page.locator('.spot')).toHaveCount(3);
  for (const [i, name] of ['Grand-Zambi', 'Mairie de Kribi 2e', 'Centre pastoral Saint-Joseph'].entries()) {
    await expect(page.locator('.pin b').nth(i)).toHaveText(name);
    await expect(page.locator('.map iframe').nth(i)).toHaveAttribute('src', /ll=\d/);
  }
});

test('the logo files exist', async ({ page, request }) => {
  const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').evaluateAll((l) => l.map((e) => e.href));
  expect(icons).toHaveLength(5);
  for (const url of icons) expect((await request.get(url)).headers()['content-type']).not.toContain('html');
});
