import { expect, type Page } from '@playwright/test';

/** Fails the test on any console error or uncaught exception. */
export function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return {
    expectClean: () => expect(errors, 'console errors').toEqual([]),
  };
}

/** The board row for one engineer. */
export function row(page: Page, name: string) {
  return page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
}

/** Opens a move from the board: a drawer on a wide screen, its own page on a phone. */
export async function openMove(page: Page, name: string, isMobile: boolean) {
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name, exact: true }).click();
  if (isMobile) {
    await expect(page).toHaveURL(/\/moves\/mv-/);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    // The move page is server-rendered: wait for React to take over before clicking.
    await page.waitForLoadState('networkidle');
    return page.locator('main');
  }
  const drawer = page.getByRole('dialog', { name });
  await expect(drawer).toBeVisible();
  return drawer;
}
