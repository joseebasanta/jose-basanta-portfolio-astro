import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  await page.goto('/');
});

// Moves at finger speed (one step per 60 Hz frame) and rests before lifting. A burst of
// timestamp-identical moves reads as an extreme fling, and Chrome then spends the next
// tap stopping that fling instead of clicking, which a real swipe does not do.
const touchDrag = async (page: Page, x: number, y: number, dx: number, dy = 0) => {
  const session = await page.context().newCDPSession(page);
  const frame = 1000 / 60;
  const start = Date.now() / 1000;
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    ms: number,
    point?: { x: number; y: number },
  ) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: point ? [point] : [],
      timestamp: start + ms / 1000,
    });
  await touch('touchStart', 0, { x, y });
  for (let step = 1; step <= 4; step++) {
    await touch('touchMove', step * frame, { x: x + (dx * step) / 4, y: y + (dy * step) / 4 });
  }
  const end = { x: x + dx, y: y + dy };
  await touch('touchMove', 12 * frame, end);
  await touch('touchEnd', 13 * frame);
  await session.detach();
};

test('mobile metadata keeps zoom available and browser chrome matches the dark page', async ({
  page,
}) => {
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewport).toContain('viewport-fit=cover');
  expect(viewport).toContain('interactive-widget=resizes-content');
  expect(viewport).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(
      page.locator(`meta[name="theme-color"][media="(prefers-color-scheme: ${scheme})"]`),
    ).toHaveAttribute('content', '#101010');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  }
  await expect(page.locator('html')).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('a.about-trigger')).toHaveCSS('user-select', 'none');
  expect(
    await page.locator('.profile-bio').evaluate((el) => getComputedStyle(el).userSelect),
  ).not.toBe('none');
});

test('touch controls have comfortable targets and immediate press feedback without sticky hover', async ({
  page,
}) => {
  for (const element of await page
    .locator(
      '.profile-actions button, .profile-actions .about-trigger, .gallery-nav a, .profile-links a',
    )
    .all()) {
    const box = (await element.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const about = page.locator('a.about-trigger');
  const background = await about.evaluate((el) => getComputedStyle(el).backgroundColor);
  await about.hover();
  await expect(about).toHaveCSS('background-color', background);
  const box = (await about.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(about).toHaveCSS('opacity', '0.7');
  await page.mouse.up();
  await expect(page).toHaveURL(/\/about$/);
  const back = page.locator('.about-back');
  const backBox = (await back.boundingBox())!;
  expect(backBox.width).toBeGreaterThanOrEqual(44);
  expect(backBox.height).toBeGreaterThanOrEqual(44);
  await back.tap();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('a.about-trigger')).toHaveCSS('background-color', background);
});

test('safe-area layouts keep close buttons and carousel controls reachable in both orientations', async ({
  page,
}) => {
  test.setTimeout(60000);
  for (const viewport of [
    { width: 390, height: 844, top: 47, right: 0, bottom: 34, left: 0 },
    { width: 844, height: 390, top: 0, right: 44, bottom: 21, left: 44 },
    { width: 568, height: 320, top: 0, right: 0, bottom: 16, left: 0 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    // Override the env-backed tokens to exercise layout math. This does not emulate Safari chrome.
    await page.evaluate((insets) => {
      for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
        document.documentElement.style.setProperty(`--safe-area-${edge}`, `${insets[edge]}px`);
      }
    }, viewport);
    await page.locator('[data-view="visual-craft"]').tap();
    await page.locator('[data-project="abstract-forms"]').tap();
    const dialog = page.locator('#project-abstract-forms');
    await expect(dialog.locator('.card-deck-controls')).toBeVisible();
    await expect
      .poll(() =>
        dialog
          .locator('.visual-project-panel')
          .evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length),
      )
      .toBe(0);
    for (const target of ['[data-close]', '.card-deck-controls', '.card-deck-stack']) {
      const box = (await dialog.locator(target).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(viewport.left - 0.5);
      expect(box.y).toBeGreaterThanOrEqual(viewport.top - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - viewport.right + 0.5);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - viewport.bottom + 0.5);
    }
    await dialog.locator('[data-close]').tap();
    await page.locator('[data-view="work"]').tap();
  }
});

test('native thumbnail scrolling and custom card swipes preserve zoom and background scroll', async ({
  page,
}) => {
  await page.locator('[data-project="banesco"]').tap();
  const dialog = page.locator('#project-banesco');
  const row = dialog.locator('.project-gallery-thumbnails');
  await row.scrollIntoViewIfNeeded();
  await dialog
    .locator('[data-gallery-image]')
    .nth(1)
    .evaluate((image) => (image as HTMLImageElement).decode());
  const thumbnails = row.locator('[data-gallery-thumbnail]');
  await thumbnails.nth(1).dispatchEvent('pointerenter', { pointerType: 'mouse' });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(thumbnails.first()).toHaveAttribute('aria-pressed', 'true');
  await thumbnails.nth(1).tap();
  await expect(thumbnails.nth(1)).toHaveAttribute('aria-pressed', 'true');
  const box = (await row.boundingBox())!;
  await touchDrag(page, box.x + box.width * 0.8, box.y + box.height / 2, -150);
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(row).toHaveCSS('overscroll-behavior-x', 'contain');
  await dialog.locator('[data-close]').tap();
  await page.locator('[data-view="visual-craft"]').tap();
  await page.locator('[data-project="abstract-forms"]').tap();
  const craft = page.locator('#project-abstract-forms');
  const stack = craft.locator('.card-deck-stack');
  await expect(stack).toBeVisible();
  await expect
    .poll(() =>
      craft
        .locator('.visual-project-panel')
        .evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
  await expect(stack).toHaveCSS('touch-action', 'pan-y pinch-zoom');
  const card = (await stack.boundingBox())!;
  const scroll = await page.evaluate(() => scrollY);
  await touchDrag(page, card.x + card.width / 2, card.y + card.height / 2, -card.width * 0.4);
  await expect(craft.locator('.card-deck-count b')).toHaveText('02');
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  await craft.locator('[data-close]').tap();
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
});

test('small and landscape pages fit without squeezing header links', async ({ page }) => {
  test.setTimeout(60000);
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    for (const route of ['/', '/about', '/playground', '/work/nimbus-expense-tracker']) {
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      for (const link of await page.locator('header nav a').all()) {
        const box = (await link.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }
  }
});

test('touch input does not leave the magnetic demo displaced', async ({ page }) => {
  await page.goto('/playground');
  const button = page.getByRole('button', { name: 'Hover me', exact: true });
  await button.scrollIntoViewIfNeeded();
  await page.locator('astro-island[component-url*="MagneticButton"]:not([ssr])').waitFor();
  const box = (await button.boundingBox())!;
  await touchDrag(page, box.x + box.width / 2, box.y + box.height / 2, 4);
  await expect
    .poll(() => button.evaluate((el) => getComputedStyle(el).transform))
    .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
});

test('About page keeps its back link and content inside the safe area in both orientations', async ({
  page,
}) => {
  await page.goto('/about');
  for (const viewport of [
    { width: 390, height: 844, top: 47, right: 0, bottom: 34, left: 0 },
    { width: 844, height: 390, top: 0, right: 44, bottom: 21, left: 44 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate((insets) => {
      for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
        document.documentElement.style.setProperty(`--safe-area-${edge}`, `${insets[edge]}px`);
      }
      scrollTo(0, 0);
    }, viewport);
    const back = (await page.locator('.about-back').boundingBox())!;
    expect(back.y).toBeGreaterThanOrEqual(viewport.top);
    expect(back.x).toBeGreaterThanOrEqual(viewport.left);
    const title = (await page.locator('#about-title').boundingBox())!;
    expect(title.x).toBeGreaterThanOrEqual(viewport.left);
    expect(title.x + title.width).toBeLessThanOrEqual(viewport.width - viewport.right);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
