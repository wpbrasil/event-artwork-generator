const { test, expect } = require('@playwright/test');
const { startPlayground } = require('./playground');

let site;
test.beforeAll(async () => { site = await startPlayground({ frontPage: false }); });
test.afterAll(async () => { await site?.close(); });

test('the front page only changes on request and deactivation restores it', async ({ page }) => {
  const original = page.getByRole('heading', { name: 'Original front page' });
  const generator = page.getByRole('heading', { name: 'Event Artwork Generator', level: 1 });

  // Activation leaves the front page alone.
  await page.goto(site.serverUrl);
  await expect(original).toBeVisible();

  await page.goto(`${site.serverUrl}/wp-login.php`);
  await page.getByLabel('Username or Email Address').fill('admin');
  await page.getByLabel('Password', { exact: true }).fill('password');
  await page.getByRole('button', { name: 'Log In' }).click();

  // Without a valid nonce nothing changes.
  const response = await page.goto(`${site.serverUrl}/wp-admin/admin-post.php?action=wpbr_artes_set_front_page`);
  expect(response.status()).toBe(403);
  await page.goto(site.serverUrl);
  await expect(original).toBeVisible();

  await page.goto(`${site.serverUrl}/wp-admin/plugins.php`);
  const plugin = page.locator('tr[data-slug="event-artwork-generator"]');
  await plugin.getByRole('link', { name: 'Use as front page' }).click();
  await page.goto(`${site.serverUrl}/?wpbr_lang=en_US`);
  await expect(generator).toBeVisible();

  await page.goto(`${site.serverUrl}/wp-admin/plugins.php`);
  await expect(plugin.getByRole('link', { name: 'Open generator' })).toBeVisible();
  await expect(plugin.getByRole('link', { name: 'Use as front page' })).toHaveCount(0);
  await plugin.getByRole('link', { name: 'Deactivate' }).click();
  await page.goto(site.serverUrl);
  await expect(original).toBeVisible();

  // Activating again does not take over the front page either.
  await page.goto(`${site.serverUrl}/wp-admin/plugins.php`);
  await plugin.getByRole('link', { name: /^Activate/ }).click();
  await page.goto(site.serverUrl);
  await expect(original).toBeVisible();
});
