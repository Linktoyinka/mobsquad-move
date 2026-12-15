import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function noViolations(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();
  expect(
    violations.map(
      (v) => `${where}: ${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
    where,
  ).toEqual([]);
}

test('every screen passes axe', async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await noViolations(page, 'welcome');

  await page.goto('/moves');
  await noViolations(page, 'board');
  await page.getByRole('radio', { name: /^Gap/ }).check();
  await noViolations(page, 'board filtered');

  // The board opens a move in place only once React has taken over the server-rendered page.
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'Mateo Alvarez', exact: true }).click();
  if (isMobile) await expect(page).toHaveURL(/\/moves\/mv-mateo-alvarez/);
  await expect(page.getByRole('button', { name: 'Mark step done' })).toBeVisible();
  await page.getByRole('button', { name: 'Add note' }).click();
  await noViolations(page, isMobile ? 'move page with error' : 'move drawer with error');

  await page.goto('/planner');
  await noViolations(page, 'planner');
  await page.getByRole('button', { name: 'Add to moves' }).click();
  await noViolations(page, 'planner with errors');

  await page.goto('/my-move');
  await expect(page.locator('ms-countdown').first()).toHaveAttribute('aria-label', /Landing/);
  await noViolations(page, 'my move');
});

test('the board can be used with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard path on desktop');
  await page.goto('/moves');
  const first = page.getByRole('link', { name: 'Arjun Venkataraman', exact: true });
  await first.focus();
  await page.keyboard.press('Enter');
  const drawer = page.getByRole('dialog', { name: 'Arjun Venkataraman' });
  await expect(drawer).toBeVisible();
  // The modal drawer keeps focus: Tab moves through its controls, not the board behind it.
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Tab');
  expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
});
