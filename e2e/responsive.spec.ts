import { expect, test } from '@playwright/test';

const WIDTHS = [320, 375, 414, 768, 1024, 1280];
const PAGES = ['/', '/moves', '/moves/mv-mateo-alvarez', '/planner', '/my-move'];

test.describe('responsive layout', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set per test');

  for (const width of WIDTHS) {
    test(`no sideways scroll and big enough targets at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.locator('main h1')).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflows at ${width}px`).toBeLessThanOrEqual(0);

        // Buttons, inputs and the main links are at least 40px tall (inline text links excepted).
        const small = await page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>(
              'button, select, input:not([type="file"]):not([type="radio"]), .button, nav a, main ol a',
            ),
          ]
            .filter((el) => el.offsetParent !== null)
            // A board row's name link stretches over the whole row, so the row is the target.
            .map((el) => ({
              el,
              h: (el.dataset.stretched !== undefined
                ? el.closest('li')!
                : el
              ).getBoundingClientRect().height,
            }))
            .filter(({ h }) => h < 40)
            .map(
              ({ el, h }) =>
                `${el.tagName} "${el.textContent?.trim().slice(0, 30)}" ${Math.round(h)}px`,
            ),
        );
        expect(small, `${path} small targets at ${width}px`).toEqual([]);
      }
    });
  }
});
