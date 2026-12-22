const { test, expect } = require('@playwright/test');
const { startPlayground } = require('./playground');

let site;

test.beforeAll(async () => { site = await startPlayground(); });
test.afterAll(async () => { await site?.close(); });
test.beforeEach(async ({ page }) => { await open(page, 'en_US'); });

async function open(page, language) {
  await page.goto(`${site.serverUrl}/?wpbr_lang=${language}`);
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
}

async function typeCity(page, name) {
  const city = page.getByLabel('City', { exact: true });
  await city.fill('');
  await city.pressSequentially(name);
}

const template = (page, value) => page.locator(`input[name=wpbr-template][value=${value}]`);
const mode = (page, value) => page.locator(`input[name=wpbr-mode][value=${value}]`);

test('typing a city whose name starts with a listed one keeps the previous settings', async ({ page }) => {
  await typeCity(page, 'Porto Velho');
  await expect(template(page, 'brasil')).toBeChecked();
  await expect(page.locator('#wpbr-tz')).toHaveValue('BRT');
});

test('a listed city still applies its template and time zone', async ({ page }) => {
  await typeCity(page, 'Porto');
  await expect(template(page, 'portugal')).toBeChecked();
  await expect(page.locator('#wpbr-tz')).toHaveValue('WET');
});

test('changing the city keeps the event type the organizer picked', async ({ page }) => {
  await mode(page, 'online').check({ force: true });
  await typeCity(page, 'Curitiba');
  await expect(mode(page, 'online')).toBeChecked();
});

test('online communities switch the event type and leaving them switches it back', async ({ page }) => {
  await typeCity(page, 'Portugal');
  await expect(mode(page, 'online')).toBeChecked();
  await page.locator('#wpbr-title').focus();
  await typeCity(page, 'Curitiba');
  await expect(mode(page, 'presencial')).toBeChecked();
});

test('Portuguese events use WEST in summer and WET in winter', async ({ page }) => {
  const tz = page.locator('#wpbr-tz');
  await typeCity(page, 'Lisboa');
  for (const [date, expected] of [['2027-06-10', 'WEST'], ['2027-12-10', 'WET'], ['2027-03-27', 'WET'], ['2027-03-28', 'WEST'], ['2027-10-30', 'WEST'], ['2027-10-31', 'WET']]) {
    await page.locator('#wpbr-date').fill(date);
    await expect(tz, date).toHaveValue(expected);
  }
  // A city chosen after the date gets the right one too.
  await page.locator('#wpbr-date').fill('2027-06-10');
  await typeCity(page, 'Curitiba');
  await expect(tz).toHaveValue('BRT');
  await typeCity(page, 'Faro');
  await expect(tz).toHaveValue('WEST');
});

test('a time zone typed by the organizer is not replaced when the date changes', async ({ page }) => {
  await page.locator('#wpbr-tz').fill('UTC');
  await page.locator('#wpbr-date').fill('2027-06-10');
  await expect(page.locator('#wpbr-tz')).toHaveValue('UTC');
});

test('transparent areas of a speaker photo become white, not black', async ({ page }) => {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 100;
    canvas.getContext('2d').fillRect(40, 40, 20, 20);
    return canvas.toDataURL('image/png');
  });
  await page.locator('#wpbr-talks input[type=file]').setInputFiles({ name: 'cutout.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') });
  const photo = page.locator('#wpbr-talks img');
  await expect(photo).toBeVisible();
  const corner = await photo.evaluate(async (img) => {
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(img, 0, 0);
    return Array.from(ctx.getImageData(5, 5, 1, 1).data);
  });
  expect(Math.min(...corner)).toBeGreaterThan(250);
});

test('keyboard focus follows a talk that is moved and survives a removal', async ({ page }) => {
  await page.getByRole('button', { name: 'Add talk' }).click();
  await page.getByRole('button', { name: 'Add talk' }).click();
  const talks = page.locator('#wpbr-talks .wpbr-item');
  await talks.nth(0).locator('[data-action=down]').focus();
  await page.keyboard.press('Enter');
  await expect(talks.nth(1).locator('[data-action=down]')).toBeFocused();
  await page.keyboard.press('Enter');
  // The last item has no "Move down" button, so focus goes to "Move up".
  await expect(talks.nth(2).locator('[data-action=up]')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(talks.nth(0).locator('[data-action=down]')).toBeFocused();
  await talks.nth(2).locator('[data-action=remove]').focus();
  await page.keyboard.press('Enter');
  await expect(talks.nth(1).locator('[data-action=remove]')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(talks).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add talk' })).toBeFocused();
});

test('browser agents get the summer time zone unless they supply one', async ({ page }) => {
  await page.addInitScript(() => {
    window.agentTools = {};
    document.modelContext = { registerTool: async (tool) => { window.agentTools[tool.name] = tool; } };
  });
  await page.reload();
  await page.waitForFunction(() => window.agentTools.update_event);
  const update = (args) => page.evaluate((input) => window.agentTools.update_event.execute(input), args);
  expect(await update({ city: 'Lisboa', date: '2027-06-10' })).toEqual({ status: 'updated' });
  await expect(page.locator('#wpbr-tz')).toHaveValue('WEST');
  await update({ date: '2027-06-11', tz: 'WET' });
  await expect(page.locator('#wpbr-tz')).toHaveValue('WET');
});

test('every Portuguese community has readable accent text on dark artwork', async ({ page }) => {
  const ratios = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    const luminance = (color) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return window.wpbrArtes.cities.filter((city) => city.template === 'portugal').map((city) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const used = {};
      const fillText = ctx.fillText.bind(ctx);
      ctx.fillText = (text, x, y) => { used[text] = ctx.fillStyle; fillText(text, x, y); };
      window.WPBRArtesRenderer.render(canvas, { ...city, theme: 'dark', header: 'Community', subheader: 'Subheader', dateText: '', timeText: '', title: 'Title', titleWeight: '400', description: '', venue: '', highlight: 'Highlight', talks: [], sponsors: [], landmark: null }, window.wpbrArtes.formats[0]);
      const [r, g, b] = ctx.getImageData(1000, 5, 1, 1).data;
      const background = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
      const contrast = (color) => (luminance(color) + 0.05) / (luminance(background) + 0.05);
      return { id: city.id, worst: Math.min(contrast(used.Subheader), contrast(used.Highlight)) };
    });
  });
  expect(ratios.map((city) => city.id).sort()).toEqual(['faro', 'lisboa', 'porto', 'portugal']);
  expect(ratios.filter((city) => city.worst < 4.5)).toEqual([]);
});

test('a draft saved before templates existed keeps the Brazil look in pt_PT', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('wpbr-artes-state-v1', JSON.stringify({ version: 2, city: 'sao-paulo', landmark: 'masp', tz: 'BRT', title: 'Old draft', auto: { header: true, subheader: true } })));
  await open(page, 'pt_PT');
  await expect(page.locator('#wpbr-title')).toHaveValue('Old draft');
  await expect(template(page, 'brasil')).toBeChecked();
});

test('a first visit in pt_PT starts with the Portugal template', async ({ page }) => {
  await open(page, 'pt_PT');
  await expect(template(page, 'portugal')).toBeChecked();
});

test('starting over clears the unsaved draft warning', async ({ page }) => {
  await page.evaluate(() => {
    window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.locator('#wpbr-title').fill('Not saved');
  await expect(page.locator('#wpbr-notice')).toBeVisible();
  await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem; });
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.locator('#wpbr-title')).toHaveValue('');
  await expect(page.locator('#wpbr-notice')).toBeHidden();
});

test('the page does not scroll sideways on a 320px screen in any language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const language of ['en_US', 'pt_BR', 'pt_PT', 'es_ES']) {
    await open(page, language);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), language).toBeLessThanOrEqual(0);
  }
});
