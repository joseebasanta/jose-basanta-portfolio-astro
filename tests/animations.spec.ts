import { expect, test, type Page, type Locator } from '@playwright/test';

const settle = async (element: Locator) => {
  await expect
    .poll(() =>
      element.evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
};

const openCraft = async (page: Page) => {
  await page.locator('[data-view="visual-craft"]').click();
  await page.locator('[data-project="abstract-forms"]').click();
  const dialog = page.locator('#project-abstract-forms');
  await expect(dialog.locator('.card-deck')).toBeVisible();
  await settle(dialog.locator('.visual-project-panel'));
  return dialog;
};

test.beforeEach(async ({ page, baseURL }) => {
  // External previews and analytics must not make the interaction checks depend on the network.
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  await page.goto('/');
});

test('rapid carousel input preserves every step and reversal', async ({ page }) => {
  const dialog = await openCraft(page);
  await dialog.evaluate(async (el) => {
    const next = el.querySelector<HTMLButtonElement>('[aria-label="Next image"]')!;
    for (let i = 0; i < 3; i++) {
      next.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  });
  await expect(dialog.locator('.card-deck-count b')).toHaveText('04');
  await dialog.evaluate(async (el) => {
    el.querySelector('[aria-label="Next image"]')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 1 }),
    );
    await new Promise((resolve) => setTimeout(resolve, 40));
    el.querySelector('[aria-label="Previous image"]')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 1 }),
    );
  });
  await expect(dialog.locator('.card-deck-count b')).toHaveText('04');
  await expect(dialog.locator('[data-motion="fly"]')).toHaveCount(0);
  await expect(dialog.locator('.card-deck-count b')).toHaveText('04');
});

test('keyboard carousel navigation wraps, skips flights and cancels old motion', async ({
  page,
}) => {
  const dialog = await openCraft(page);
  const carousel = dialog.locator('.card-deck');
  const total = Number(
    (await dialog.locator('.card-deck-count').textContent())!.split('/')[1].trim(),
  );
  await carousel.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('.card-deck-count b')).toHaveText(String(total).padStart(2, '0'));
  await expect(dialog.locator('[data-motion="fly"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Next image', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog.locator('.card-deck-count b')).toHaveText('01');
  await page.keyboard.press('Space');
  await expect(dialog.locator('.card-deck-count b')).toHaveText('02');
  await expect(dialog.locator('[data-motion="fly"]')).toHaveCount(0);
  await dialog.evaluate((el) =>
    el
      .querySelector('[aria-label="Next image"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })),
  );
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('.card-deck-count b')).toHaveText('02');
  await expect(dialog.locator('[data-motion="fly"]')).toHaveCount(0);
  await settle(dialog.locator('.card-deck-print[data-top]'));
});

test('drawer loads previews immediately and handles interrupted dismissal', async ({ page }) => {
  const trigger = page.locator('[data-project="intellivia"]');
  const dialog = page.locator('#project-intellivia');
  await trigger.evaluate((el) =>
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })),
  );
  await expect(dialog.locator('[data-project-website]')).toHaveAttribute('src', /https?:/);
  const entry = await dialog
    .locator('.visual-project-panel')
    .evaluate((el) => el.getAnimations().map((a) => a.effect!.getTiming().duration));
  expect(entry).toContain(400);
  await dialog
    .locator('[data-close]')
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  const exit = await dialog
    .locator('.visual-project-panel')
    .evaluate((el) => el.getAnimations().map((a) => a.effect!.getTiming().duration));
  expect(exit).toContain(200);
  await expect(dialog).not.toHaveAttribute('open');
  await expect(dialog.locator('[data-project-website]')).not.toHaveAttribute('src');
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
  await expect(trigger).toBeFocused();
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAttribute('data-instant', '');
  await expect(dialog.locator('[data-project-website]')).toHaveAttribute('src', /https?:/);
  await settle(dialog.locator('.visual-project-panel'));
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open');
});

test('filters change instantly without shimmer and support history', async ({ page }) => {
  const visual = page.locator('[data-view="visual-craft"]');
  await visual.focus();
  await page.keyboard.press('Enter');
  await expect(visual).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-project="abstract-forms"]')).toBeVisible();
  expect(await visual.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.locator('[data-view="work"]').click();
  await expect(page.locator('[data-project="banesco"]')).toBeVisible();
  await page.goBack();
  await expect(visual).toHaveAttribute('aria-current', 'true');
  await page.goForward();
  await expect(page.locator('[data-view="work"]')).toHaveAttribute('aria-current', 'true');
});

test('preference changes stop active gallery and drawer movement', async ({ page }) => {
  await page.locator('[data-project="banesco"]').click();
  const dialog = page.locator('#project-banesco');
  await settle(dialog.locator('.visual-project-panel'));
  const first = dialog.locator('[data-gallery-thumbnail]').first();
  await first.hover();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => first.evaluate((el) => getComputedStyle(el).transform))
    .toBe('matrix(1, 0, 0, 1, 0, 0)');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page
    .locator('[data-project="banesco"]')
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dialog).toHaveAttribute('data-instant', '');
  await expect
    .poll(() =>
      dialog.locator('.visual-project-panel').evaluate((el) => getComputedStyle(el).transform),
    )
    .toBe('none');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
});

test('dragging can be canceled or completed without locking navigation', async ({
  page,
  isMobile,
}) => {
  const dialog = await openCraft(page);
  const card = dialog.locator('.card-deck-print[data-top]');
  const box = (await card.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const dragBy = async (distance: number) => {
    if (isMobile) {
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + distance, y }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + distance, y, { steps: 4 });
      await page.mouse.up();
    }
  };
  await dragBy(10);
  await expect(dialog.locator('.card-deck-count b')).toHaveText('01');
  await settle(card);
  await dragBy(box.width * 0.4);
  await expect(dialog.locator('.card-deck-count b')).toHaveText('02');
  await dialog.getByRole('button', { name: 'Previous image', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog.locator('.card-deck-count b')).toHaveText('01');
  await expect(dialog.locator('[data-motion]')).toHaveCount(0);
});

test('autoplay advances and pauses while keyboard focus is inside the carousel', async ({
  page,
}) => {
  const dialog = await openCraft(page);
  await expect(dialog.locator('.card-deck-count b')).toHaveText('02', { timeout: 6500 });
  await dialog.locator('.card-deck').focus();
  await page.waitForTimeout(4400);
  await expect(dialog.locator('.card-deck-count b')).toHaveText('02');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open');
  await page.locator('[data-project="abstract-forms"]').click();
  await expect(dialog.locator('.card-deck-count b')).toHaveText('01');
});

test('dismissal restores focus and allows reopening', async ({ page }) => {
  const trigger = page.locator('[data-project="banesco"]');
  const dialog = page.locator('#project-banesco');
  await trigger.click();
  await settle(dialog.locator('.visual-project-panel'));
  const panel = (await dialog.locator('.visual-project-panel').boundingBox())!;
  if (panel.x > 0) {
    await page.mouse.click(panel.x / 2, 10);
  } else {
    // A full-width mobile drawer has no exposed backdrop.
    await dialog.locator('[data-close]').click();
  }
  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toHaveAttribute('open');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/dialog-open/);
});

test('other portfolio routes render without script errors or horizontal overflow', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of ['/about', '/playground', '/work/nimbus-expense-tracker']) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  expect(errors).toEqual([]);
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const project of ['banesco', 'wallet']) {
    test(`${project} thumbnails stay stationary and keyboard selection remains usable`, async ({
      page,
    }) => {
      expect(
        await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),
      ).toBe(true);
      await page.locator(`[data-project="${project}"]`).click();
      const dialog = page.locator(`#project-${project}`);
      const first = dialog.locator('[data-gallery-thumbnail]').first();
      await first.hover();
      await expect
        .poll(() => first.evaluate((el) => getComputedStyle(el).transform))
        .toBe('matrix(1, 0, 0, 1, 0, 0)');
      await first.focus();
      await page.keyboard.press('End');
      const last = dialog.locator('[data-gallery-thumbnail]').last();
      await expect(last).toBeFocused();
      await expect(last).toHaveAttribute('aria-pressed', 'true');
      const transforms = await dialog
        .locator('[data-gallery-thumbnail]')
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
      expect(transforms.every((transform) => transform === 'matrix(1, 0, 0, 1, 0, 0)')).toBe(true);
    });
  }

  test('experience text stays stationary and the external close button works', async ({ page }) => {
    const trigger = page.locator('[data-open="about-dialog"]');
    await trigger.click();
    const dialog = page.locator('#about-dialog');
    const row = dialog.locator('.about-experience').first();
    await row.scrollIntoViewIfNeeded();
    const text = row.locator('.about-experience-position');
    const before = await text.boundingBox();
    await row.hover();
    await expect
      .poll(() => text.evaluate((el) => getComputedStyle(el).transform))
      .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    const after = await text.boundingBox();
    expect(after!.x).toBeCloseTo(before!.x, 1);
    await row.focus();
    await expect
      .poll(() => text.evaluate((el) => getComputedStyle(el).transform))
      .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    const close = dialog.locator('[data-close]');
    const panel = await dialog.boundingBox();
    const button = await close.boundingBox();
    expect(button!.x >= panel!.x + panel!.width || button!.y + button!.height <= panel!.y).toBe(
      true,
    );
    await close.click();
    await expect(dialog).not.toHaveAttribute('open');
    await expect(trigger).toBeFocused();
  });
});

for (const preference of ['no-preference', 'reduce'] as const) {
  for (const project of ['banesco', 'wallet']) {
    test(`focus ring stays inside the gallery edges: ${project}, ${preference}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: preference });
      await page.locator(`[data-project="${project}"]`).click();
      const dialog = page.locator(`#project-${project}`);
      await settle(dialog.locator('.visual-project-panel'));
      await page.keyboard.press('Tab');
      const buttons = dialog.locator('[data-gallery-thumbnail]');
      await buttons.first().focus();

      for (const edge of ['first', 'last'] as const) {
        if (edge === 'last') await page.keyboard.press('End');
        const button = buttons[edge]();
        await button.focus();
        await expect(button).toBeFocused();
        await expect.poll(() => button.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
        const ring = await button.evaluate((el) => {
          const style = getComputedStyle(el);
          const width = Number.parseFloat(style.outlineWidth);
          const outset = Math.max(0, width + Number.parseFloat(style.outlineOffset));
          const rect = el.getBoundingClientRect();
          const row = el.closest('.project-gallery-thumbnails')!;
          const clip = row.getBoundingClientRect();
          return {
            width,
            style: style.outlineStyle,
            left: rect.left - outset,
            right: rect.right + outset,
            top: rect.top - outset,
            bottom: rect.bottom + outset,
            clipLeft: clip.left + row.clientLeft,
            clipRight: clip.left + row.clientLeft + row.clientWidth,
            clipTop: clip.top + row.clientTop,
            clipBottom: clip.top + row.clientTop + row.clientHeight,
          };
        });
        expect(ring.width).toBeGreaterThan(0);
        expect(ring.style).not.toBe('none');
        expect(ring.left).toBeGreaterThanOrEqual(ring.clipLeft - 0.5);
        expect(ring.right).toBeLessThanOrEqual(ring.clipRight + 0.5);
        expect(ring.top).toBeGreaterThanOrEqual(ring.clipTop - 0.5);
        expect(ring.bottom).toBeLessThanOrEqual(ring.clipBottom + 0.5);
      }
    });
  }
}
