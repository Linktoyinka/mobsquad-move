import { expect, test } from '@playwright/test';
import { openMove, row, watchConsole } from './helpers';

test('the welcome screen explains the product and leads into both views', async ({ page }) => {
  const console = watchConsole(page);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: /Every engineer's move to Canada/ }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Try it in four steps' })).toBeVisible();
  await expect(page.getByText('Concept by Abdullahi Afolabi. Sample data.')).toBeVisible();

  await page.getByRole('link', { name: 'Open the client board' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Moves' })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: "See Priya's move" }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /Your move to Toronto, Priya/ }),
  ).toBeVisible();
  console.expectClean();
});

test('a client finds the gaps and moves a step forward', async ({ page, isMobile }) => {
  const console = watchConsole(page);
  await page.goto('/moves');
  await expect(page.getByRole('heading', { level: 1, name: 'Moves' })).toBeVisible();

  await page.getByRole('radio', { name: /^Gap/ }).check();
  await expect(row(page, 'Mateo Alvarez')).toBeVisible();
  await expect(row(page, 'Tomasz Wróbel')).toContainText('53 days at risk');
  await expect(row(page, 'Priya Raman')).toHaveCount(0);

  await page.getByRole('radio', { name: /^All/ }).check();
  await page.getByRole('combobox', { name: 'Office' }).selectOption('CALGARY');
  await expect(row(page, 'Hyun-woo Baek')).toBeVisible();
  await expect(row(page, 'Mateo Alvarez')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Office' }).selectOption('ALL');

  // Mark Daniela's current step done and add a note.
  const detail = await openMove(page, 'Daniela Ferraz', isMobile);
  const current = detail.locator('li[aria-current="step"]');
  const before = (await current.locator('div > span').first().innerText())
    .split(/[,\n]/)[0]!
    .trim();
  expect(before.length).toBeGreaterThan(0);
  await detail.getByRole('button', { name: 'Mark step done' }).click();
  await expect(detail.getByRole('status')).toContainText(`${before} marked done`);
  await expect(current).not.toContainText(before);

  const note = `Handover call booked ${isMobile ? 'from a phone' : 'from a laptop'}.`;
  await detail.getByRole('textbox', { name: 'Note' }).fill(note);
  await detail.getByRole('button', { name: 'Add note' }).click();
  await expect(detail.locator('p', { hasText: note }).last()).toBeVisible();
  await expect(detail.getByRole('textbox', { name: 'Note' })).toHaveValue('');
  console.expectClean();
});

test('the drawer closes with Escape and gives focus back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'drawer is for wide screens');
  await page.goto('/moves');
  await page.getByRole('link', { name: 'Mateo Alvarez', exact: true }).click();
  await expect(page).toHaveURL(/\?move=mv-mateo-alvarez/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Mateo Alvarez', exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/moves$/);
});

test('the CSV export downloads the board', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same endpoint on both');
  await page.goto('/moves');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Export CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^harbourline-moves-\d{4}-\d{2}-\d{2}\.csv$/);
});

test('the gap planner recalculates and adds a move to the board', async ({ page, isMobile }) => {
  const console = watchConsole(page);
  await page.goto('/planner');
  const verdict = page.locator('p[aria-live="polite"]');
  await expect(verdict).toContainText('Gap');

  await page.getByRole('button', { name: 'Try filing today' }).click();
  await expect(verdict).toContainText('Tight');

  const name = isMobile ? 'Ines Carvalho' : 'Kwame Mensah';
  await page.getByLabel("Engineer's name").fill(name);
  await page.getByLabel('Role').fill('iOS Engineer');
  await page.getByLabel('US visa', { exact: true }).selectOption('L-1B');
  await page.getByRole('button', { name: 'Add to moves' }).click();
  await expect(page.getByText(`${name} is on the Moves board`)).toBeVisible();

  await page.getByRole('link', { name: 'Open the move' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.goto('/moves');
  await expect(row(page, name).last()).toContainText('Tight');
  console.expectClean();
});

test('the engineer sees what is next, counts down and sends a document', async ({ page }) => {
  const console = watchConsole(page);
  await page.goto('/moves');
  await page.getByRole('combobox', { name: 'Viewing as' }).selectOption('engineer');
  await expect(page).toHaveURL(/\/my-move$/);
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveText('My move');

  const next = page.getByRole('region', { name: "What's next" });
  await expect(next).toBeVisible();

  // The countdown is a real custom element with its own shadow root.
  const landing = page.locator('ms-countdown[label="Landing in Canada"]');
  await expect(landing).toHaveAttribute('aria-label', /^Landing in Canada: (in \d+ days?|today)/);
  expect(await landing.evaluate((el) => el.shadowRoot !== null)).toBe(true);
  await expect(landing.locator('.num').first()).toHaveText(/^\d+$/);

  const send = page.getByLabel(/^Send /).first();
  const docName = (await send.getAttribute('aria-label'))!.replace('Send ', '');
  await send.setInputFiles({
    name: 'scan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  const doc = page.getByRole('listitem').filter({ hasText: docName });
  await expect(doc).toContainText('In review');
  await expect(doc).toContainText('scan.pdf, sent');
  console.expectClean();
});

test('the REST endpoints answer', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(await health.json()).toMatchObject({ status: 'ok', store: 'memory' });
  const csv = await request.get('/api/moves.csv');
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain('Priya Raman');
});
