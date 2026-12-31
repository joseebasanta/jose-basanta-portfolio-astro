import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
});

test('About me opens the full About page and the back link returns to the work', async ({
  page,
}) => {
  await page.goto('/');
  const trigger = page.locator('a.about-trigger');
  await expect(trigger).toHaveAttribute('href', '/about');
  await expect(page.locator('#about-dialog')).toHaveCount(0);
  await trigger.click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { level: 1, name: 'About me' })).toBeVisible();
  await expect(page).toHaveTitle(/^About ·/);
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('About intro places the portrait beside the heading on desktop and above it on small screens', async ({
  page,
}) => {
  await page.goto('/about');
  await page.evaluate(() => document.fonts.ready);
  const title = page.locator('#about-title');
  const photo = page.locator('.about-photo');
  if (page.viewportSize()!.width > 900) {
    const titleBox = (await title.boundingBox())!;
    const photoBox = (await photo.boundingBox())!;
    expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(photoBox.x);
  } else {
    const titleBox = (await title.boundingBox())!;
    const photoBox = (await photo.boundingBox())!;
    expect(photoBox.y + photoBox.height).toBeLessThanOrEqual(titleBox.y);
  }
  for (const width of [320, 390, 768, 901, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    for (const row of await page.locator('.about-experience').all()) {
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    if (width <= 900) {
      const titleBox = (await title.boundingBox())!;
      const photoBox = (await photo.boundingBox())!;
      expect(photoBox.y + photoBox.height).toBeLessThanOrEqual(titleBox.y);
    } else {
      // The portrait stays centered on the text, and is taller than it on wide screens.
      const titleBox = (await title.boundingBox())!;
      const textBox = (await page.locator('.about-bio p').last().boundingBox())!;
      const photoBox = (await photo.boundingBox())!;
      const above = titleBox.y - photoBox.y;
      const below = photoBox.y + photoBox.height - (textBox.y + textBox.height);
      expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
      expect(Math.abs(above - (width >= 1160 ? 38 : 0))).toBeLessThanOrEqual(1);
    }
  }
});

test('experience text stays aligned on hover and keyboard focus without colliding with link icons', async ({
  page,
}) => {
  await page.goto('/about');
  const row = page.locator('.about-experience').first();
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
  const roles = await page.locator('.about-experience-role').allTextContents();
  expect(roles).toEqual(['Product Designer', 'Web Designer', 'Web Designer', 'Product Designer']);
});

test('keyboard users reach the back link first and can return home', async ({ page }) => {
  await page.goto('/about');
  await page.keyboard.press('Tab');
  const back = page.getByRole('link', { name: 'Back to work' });
  await expect(back).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.about-experience').first()).toBeFocused();
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
});

test('About text stays selectable while the back link does not', async ({ page }) => {
  await page.goto('/about');
  expect(
    await page
      .locator('.about-bio p')
      .first()
      .evaluate((el) => getComputedStyle(el).userSelect),
  ).not.toBe('none');
  await expect(page.locator('.about-back')).toHaveCSS('user-select', 'none');
});

test('Back returns to the home page where the visitor left it', async ({ page }) => {
  await page.goto('/#visual-craft');
  await page.locator('a.about-trigger').scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  await page.locator('a.about-trigger').click();
  await expect(page).toHaveURL(/\/about$/);
  // Click once the page's script is running; earlier, the link is a plain link to the home page.
  await page.waitForLoadState('load');
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/\/#visual-craft$/);
  await expect(page.locator('[data-view="visual-craft"]')).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll);
});

test('Back opens the home page when About was opened directly', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('travel photos show their place on hover, and always where there is no mouse', async ({
  page,
}) => {
  await page.goto('/about', { waitUntil: 'load' });
  const photos = page.locator('.about-gallery-photo');
  const captions = photos.locator('figcaption');
  await photos.first().scrollIntoViewIfNeeded();
  const hasMouse = await page.evaluate(
    () => matchMedia('(hover: hover) and (pointer: fine)').matches,
  );

  if (!hasMouse) {
    for (const caption of await captions.all()) await expect(caption).toHaveCSS('opacity', '1');
    return;
  }

  await expect(captions.first()).toHaveCSS('opacity', '0');
  await photos.first().hover();
  await expect(captions.first()).toHaveCSS('opacity', '1');
  await expect(captions.nth(1)).toHaveCSS('opacity', '0');
  await photos.nth(1).hover();
  await expect(captions.nth(1)).toHaveCSS('opacity', '1');
  await expect(captions.first()).toHaveCSS('opacity', '0');
});
