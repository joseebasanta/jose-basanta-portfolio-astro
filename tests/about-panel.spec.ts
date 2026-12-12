import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  await page.goto('/');
});

const openAbout = async (page: Page, keyboard = false) => {
  const trigger = page.locator('[data-open="about-dialog"]');
  if (keyboard) {
    await trigger.focus();
    await page.keyboard.press('Enter');
  } else {
    await trigger.click();
  }
  const dialog = page.locator('#about-dialog');
  await expect(dialog).toHaveAttribute('open');
  await expect
    .poll(() =>
      dialog.evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
  return dialog;
};

test('About intro fits the panel and presents the portrait with the heading', async ({ page }) => {
  const dialog = await openAbout(page);
  await page.evaluate(() => document.fonts.ready);
  const title = (await dialog.locator('#about-title').boundingBox())!;
  const photo = (await dialog.locator('.about-photo').boundingBox())!;
  const scroll = (await dialog.locator('.about-scroll').boundingBox())!;
  expect(photo.y).toBeGreaterThanOrEqual(scroll.y);
  expect(photo.y + photo.height).toBeLessThanOrEqual(scroll.y + scroll.height);
  expect(title.x + title.width).toBeLessThanOrEqual(photo.x);
  if (page.viewportSize()!.width <= 900) {
    expect(Math.abs(title.y + title.height / 2 - photo.y - photo.height / 2)).toBeLessThan(1);
    const lead = (await dialog.locator('.about-bio p').first().boundingBox())!;
    expect(lead.y).toBeGreaterThan(photo.y + photo.height);
  } else {
    expect(title.y).toBeCloseTo(photo.y, 0);
  }
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await dialog.locator('.about-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    for (const row of await dialog.locator('.about-experience').all()) {
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  }
});

test('experience text stays aligned on hover and keyboard focus without colliding with link icons', async ({
  page,
}) => {
  const dialog = await openAbout(page);
  const row = dialog.locator('.about-experience').first();
  await row.scrollIntoViewIfNeeded();
  const position = row.locator('.about-experience-position');
  const before = (await position.boundingBox())!;
  const arrow = row.locator('.about-experience-link-icon');
  expect(await arrow.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0);
  await row.hover();
  await expect
    .poll(() => position.evaluate((el) => el.getBoundingClientRect().x))
    .toBeCloseTo(before.x, 1);
  await page.keyboard.press('Tab');
  await row.focus();
  await expect(row).toBeFocused();
  await expect
    .poll(() => position.evaluate((el) => el.getBoundingClientRect().x))
    .toBeCloseTo(before.x, 1);
  const text = (await position.boundingBox())!;
  const icon = (await arrow.boundingBox())!;
  expect(text.x + text.width).toBeLessThanOrEqual(icon.x);
  const roles = await dialog.locator('.about-experience-role').allTextContents();
  expect(roles).toEqual(['Product Designer', 'Web Designer', 'Web Designer', 'Product Designer']);
});

test('pointer dismissal interrupts entry and clears animation state before reopening', async ({
  page,
}) => {
  const phases = await page.evaluate(async () => {
    document
      .querySelector('[data-open="about-dialog"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    const dialog = document.querySelector<HTMLDialogElement>('#about-dialog')!;
    const entry = dialog.getAnimations().map((a) => a.effect!.getTiming().duration);
    await new Promise((resolve) => setTimeout(resolve, 60));
    const before = Number(getComputedStyle(dialog).opacity);
    dialog
      .querySelector('[data-close]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    return {
      entry,
      exit: dialog.getAnimations().map((a) => a.effect!.getTiming().duration),
      before,
      after: Number(getComputedStyle(dialog).opacity),
      closing: dialog.hasAttribute('data-closing'),
    };
  });
  expect(phases.entry).toContain(250);
  expect(phases.exit).toContain(200);
  expect(phases.closing).toBe(true);
  expect(Math.abs(phases.before - phases.after)).toBeLessThan(0.15);
  const dialog = page.locator('#about-dialog');
  await expect(dialog).not.toHaveAttribute('open');
  await expect
    .poll(() =>
      dialog.evaluate((el) => ({ opacity: el.style.opacity, transform: el.style.transform })),
    )
    .toEqual({ opacity: '', transform: '' });
  await openAbout(page, true);
  await expect(dialog).toHaveAttribute('data-instant', '');
  await expect(dialog).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open');
  await expect(page.locator('[data-open="about-dialog"]')).toBeFocused();
});

test('keyboard focus stays inside About and returns to its trigger on Escape', async ({ page }) => {
  const dialog = await openAbout(page, true);
  const close = dialog.locator('[data-close]');
  await expect(close).toBeFocused();
  await expect(close).toHaveAttribute('aria-keyshortcuts', 'Escape');
  await page.keyboard.press('Tab');
  const scroll = dialog.getByRole('region', { name: 'About details' });
  await expect(scroll).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator('.about-experience').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open');
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
  await expect(page.locator('[data-open="about-dialog"]')).toBeFocused();
});

test('selecting text toward the backdrop does not dismiss About but a backdrop click does', async ({
  page,
}) => {
  const dialog = await openAbout(page, true);
  const paragraph = dialog.locator('.about-bio p').first();
  expect(await paragraph.evaluate((el) => getComputedStyle(el).userSelect)).not.toBe('none');
  const text = (await paragraph.boundingBox())!;
  await page.mouse.move(text.x + 20, text.y + 10);
  await page.mouse.down();
  await page.mouse.move(5, text.y + 10, { steps: 6 });
  await page.mouse.up();
  await expect(dialog).toHaveAttribute('open');
  await page.mouse.click(5, text.y + 10);
  await expect(dialog).not.toHaveAttribute('open');
  await expect(page.locator('[data-open="about-dialog"]')).toBeFocused();
});

test('enabling reduced motion during About entry removes movement and leaves it usable', async ({
  page,
}) => {
  await page
    .locator('[data-open="about-dialog"]')
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dialog = page.locator('#about-dialog');
  await expect(dialog).toHaveAttribute('data-instant', '');
  await expect(dialog).toHaveCSS('transform', 'none');
  await expect(dialog).toHaveCSS('opacity', '1');
  await dialog.locator('[data-close]').click();
  await expect(dialog).not.toHaveAttribute('open');
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
});
