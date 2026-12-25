const { test, expect } = require('@playwright/test');
const { startPlayground } = require('./playground');

const key = 'wpbr-artes-state-v1';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/ZV8AAAAASUVORK5CYII=', 'base64');
let site;

test.beforeAll(async () => { site = await startPlayground(); });
test.afterAll(async () => { await site?.close(); });
test.beforeEach(async ({ page }) => { await page.goto(`${site.serverUrl}/?wpbr_lang=en_US`); await expect(page.locator('#wpbr-size')).not.toBeEmpty(); await openGroups(page); });

/** Opens the collapsed groups, so every field can be used. */
async function openGroups(page) {
  await page.locator('details.wpbr-group').evaluateAll((groups) => groups.forEach((group) => { group.open = true; }));
}

/** Everything the artwork and the texts need, so nothing is left pending. */
async function fillEssentials(page) {
  await page.getByLabel('City').fill('Curitiba');
  await page.getByLabel('Meetup title (theme)').fill('Behind the scenes');
  await page.getByLabel('Date').fill('2027-03-10');
  await page.getByLabel('Time', { exact: true }).fill('19:00');
  await page.getByLabel('Venue and address').fill('Community Hall');
  await page.getByLabel('Registration link').fill('https://example.com/rsvp');
  await page.locator('#wpbr-talks [data-key="title"]').first().fill('Blocks in practice');
  await page.locator('#wpbr-talks [data-key="speaker"]').first().fill('Ana');
}

async function saved(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
}

test('saves text and restores it after reload', async ({ page }) => {
  await page.getByLabel('Meetup title (theme)').fill('A WordPress meetup');
  await expect.poll(async () => (await saved(page))?.title).toBe('A WordPress meetup');
  await page.reload();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('A WordPress meetup');
});

test('manual headers survive reload', async ({ page }) => {
  await page.getByLabel('Next to the logo, first line').fill('Custom community');
  await page.getByLabel('Next to the logo, second line').fill('Special edition');
  await expect.poll(async () => (await saved(page))?.auto?.subheader).toBe(false);
  await page.reload();
  await expect(page.getByLabel('Next to the logo, first line')).toHaveValue('Custom community', { timeout: 2000 });
  await expect(page.getByLabel('Next to the logo, second line')).toHaveValue('Special edition');
});

test('an emptied header line stays empty', async ({ page }) => {
  const second = page.getByLabel('Next to the logo, second line');
  await second.fill('');
  await page.getByLabel('Footer highlight').fill('Free event');
  await page.getByLabel('Edition number').fill('9');
  await expect(second).toHaveValue('');
  await expect.poll(async () => (await saved(page))?.subheader).toBe('');
  await page.reload();
  await expect(second).toHaveValue('');
});

test('migrates the old automatically generated title', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ title: 'old automatic title', auto: { title: true } })), key);
  await page.reload();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('');
});

test('recovers from invalid JSON', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, '{invalid'), key);
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('');
  await expect(page.locator('#wpbr-notice')).toContainText('could not be read');
});

test('recovers valid data from malformed saved state', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ title: 'Keep this', talks: null })), key);
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty({ timeout: 3000 });
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('Keep this');
  await expect(page.locator('#wpbr-notice')).toContainText('could not be read');
});

test('keeps valid fields and items when types are wrong', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({
    title: 'Keep this', description: 42, mode: 'sideways', theme: 'dark', titleWeight: 700, edition: 18,
    talks: [null, 'text', { title: 'Blocks', speaker: 7 }, { speaker: 'Ana' }],
    sponsors: { name: 'not a list' }, landmark: 'missing-landmark',
  })), key);
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty({ timeout: 3000 });
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('Keep this');
  await expect(page.getByLabel('Edition number')).toHaveValue('18');
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(2);
  await expect(page.locator('#wpbr-talks [data-key=title]').first()).toHaveValue('Blocks');
  await expect(page.locator('#wpbr-talks [data-key=speaker]').nth(1)).toHaveValue('Ana');
  await expect(page.locator('input[name=wpbr-theme][value=dark]')).toBeChecked();
  await expect(page.locator('input[name=wpbr-title-weight][value="700"]')).toBeChecked();
  await expect(page.locator('#wpbr-notice')).toContainText('could not be read');
});

test('a clean draft shows no notice', async ({ page }) => {
  await page.getByLabel('Meetup title (theme)').fill('Fine');
  await expect.poll(async () => (await saved(page))?.title).toBe('Fine');
  await page.reload();
  await expect(page.locator('#wpbr-notice')).toBeHidden();
});

test('when storage quota is exceeded the text-only fallback is saved', async ({ page }) => {
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'wpbr-artes-state-v1' && JSON.parse(value).talks.some((talk) => talk.photo)) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await page.locator('#wpbr-talks input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#wpbr-talks img')).toBeVisible();
  await page.getByLabel('Meetup title (theme)').fill('Text kept');
  await expect.poll(async () => (await saved(page))?.title).toBe('Text kept');
  expect((await saved(page)).talks[0].photo).toBe('');
  // The photo went to IndexedDB instead, so nothing is lost and no warning shows.
  await expect(page.locator('#wpbr-notice')).toBeHidden();
  await page.reload();
  await expect(page.locator('#wpbr-talks img')).toBeVisible();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('Text kept');
});

test('warns which images will be lost when they cannot be saved anywhere', async ({ page }) => {
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'wpbr-artes-state-v1' && JSON.parse(value).talks.some((talk) => talk.photo)) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
    indexedDB.open = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.locator('#wpbr-talks input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await page.getByLabel('Meetup title (theme)').fill('Text kept');
  const notice = page.locator('#wpbr-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute('role', 'status');
  await expect(notice).toContainText('speaker photos');
  await expect.poll(async () => (await saved(page))?.title).toBe('Text kept');
  // Removing the photo leaves nothing unsaved.
  await page.locator('#wpbr-talks [data-action=clear-photo]').click();
  await expect(notice).toBeHidden();
});

test('warns when the browser saves nothing at all', async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.getByLabel('Meetup title (theme)').fill('Not saved');
  await expect(page.locator('#wpbr-notice')).toContainText('not saving your draft');
});

test('format radio group supports keyboard navigation', async ({ page }) => {
  const formats = page.getByRole('radiogroup', { name: 'Artwork format' });
  const first = formats.getByRole('radio').first();
  const second = formats.getByRole('radio').nth(1);
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(first).toBeFocused();
});

for (const [kind, selector] of [['photo', '#wpbr-talks'], ['logo', '#wpbr-sponsors']]) {
  test(`${kind} button keeps an accessible name after upload and removal`, async ({ page }) => {
    if (kind === 'logo') await page.getByRole('button', { name: 'Add logo' }).click();
    const item = page.locator(selector);
    const button = item.locator('[data-action=photo]');
    await expect(button).toHaveAccessibleName(/.+/);
    await item.locator('input[type=file]').setInputFiles({ name: 'image.png', mimeType: 'image/png', buffer: png });
    await expect(item.locator('img')).toBeVisible();
    await expect(button).toHaveAccessibleName(/.+/, { timeout: 2000 });
    await item.locator('[data-action=clear-photo]').click();
    await expect(button).toHaveAccessibleName(/.+/);
  });
}

test('photo and logo button names say which entry they change and follow reordering', async ({ page }) => {
  await page.getByRole('button', { name: 'Add talk' }).click();
  const talks = page.locator('#wpbr-talks .wpbr-item');
  await talks.nth(1).locator('input[type=file]').setInputFiles({ name: 'image.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByRole('button', { name: 'Upload photo for talk 1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change photo for talk 2', exact: true })).toBeVisible();
  await talks.nth(1).locator('[data-action=up]').click();
  await expect(page.getByRole('button', { name: 'Change photo for talk 1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload photo for talk 2', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add logo' }).click();
  await expect(page.getByRole('button', { name: 'Upload logo for supporter 1', exact: true })).toBeVisible();
});

test('image buttons open the file chooser by keyboard', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Upload photo for talk 1', exact: true });
  await button.focus();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await chooser;
});

test('form enforces the title and description character limits', async ({ page }) => {
  const title = page.getByLabel('Meetup title (theme)');
  const description = page.getByLabel('Description');
  await title.fill('T'.repeat(100));
  await description.fill('D'.repeat(220));
  await expect(title).toHaveValue('T'.repeat(90));
  await expect(description).toHaveValue('D'.repeat(200));
});

test('renders valid PNGs at the specified size for every format and theme', async ({ page }) => {
  const results = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    const data = { header: 'WordPress Community', subheader: '#18 In person', dateText: '09.NOV', timeText: '19:00 BRT', title: 'Community meetup', titleWeight: '400', description: 'A friendly event', venue: '', highlight: 'Free event', talks: [{ title: 'A talk', speaker: 'Ana', photo: null }], sponsors: [], landmark: null };
    const rows = [];
    for (const format of window.wpbrArtes.formats) for (const theme of ['light', 'dark']) {
      const canvas = document.createElement('canvas');
      const result = window.WPBRArtesRenderer.render(canvas, { ...data, theme }, format);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()).slice(0, 8));
      const decoded = await createImageBitmap(blob);
      rows.push({ id: format.id, theme, width: decoded.width, height: decoded.height, expectedWidth: format.width, expectedHeight: format.height, bytes, overflow: result.overflow });
      decoded.close();
    }
    return rows;
  });
  expect(results).toHaveLength(14);
  for (const row of results) {
    expect(row.bytes).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect([row.width, row.height]).toEqual([row.expectedWidth, row.expectedHeight]);
    expect(row.overflow).toBe(false);
  }
});

test('renders maximum-length fields and multiple speakers in every format', async ({ page }) => {
  const results = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    const data = { header: 'H'.repeat(50), subheader: 'S'.repeat(40), dateText: '09.NOV', timeText: '19:00 UTC', title: 'Title '.repeat(15), titleWeight: '700', description: 'Description '.repeat(16).slice(0, 200), venue: 'Venue '.repeat(20), highlight: 'Highlight '.repeat(6), talks: Array.from({ length: 4 }, (_, i) => ({ title: `Talk ${i} `.repeat(10), speaker: `Speaker ${i} `.repeat(6), photo: null })), sponsors: [], landmark: null };
    return window.wpbrArtes.formats.flatMap(format => ['light', 'dark'].map(theme => {
      const canvas = document.createElement('canvas');
      const result = window.WPBRArtesRenderer.render(canvas, { ...data, theme }, format);
      return { width: canvas.width, height: canvas.height, expectedWidth: format.width, expectedHeight: format.height, overflow: result.overflow, png: canvas.toDataURL('image/png').startsWith('data:image/png;base64,') };
    }));
  });
  expect(results).toHaveLength(14);
  for (const row of results) {
    expect([row.width, row.height]).toEqual([row.expectedWidth, row.expectedHeight]);
    expect(typeof row.overflow).toBe('boolean');
    expect(row.png).toBe(true);
  }
});

test('exports a PNG through the download control', async ({ page }) => {
  await fillEssentials(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download this artwork' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(bytes.readUInt32BE(16)).toBe(1920);
  expect(bytes.readUInt32BE(20)).toBe(1080);
});

test('warns when long content exceeds the layout', async ({ page }) => {
  const overflow = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    return window.WPBRArtesRenderer.render(document.createElement('canvas'), { theme: 'light', header: 'Community', subheader: '', dateText: '', timeText: '', title: 'Title', titleWeight: '400', description: 'long words '.repeat(1000), venue: '', highlight: '', talks: [], sponsors: [], landmark: null }, window.wpbrArtes.formats[0]).overflow;
  });
  expect(overflow).toBe(true);
});

test('does not throw with many speakers', async ({ page }) => {
  await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    for (const format of window.wpbrArtes.formats) for (const count of [0, 1, 23, 24, 30]) {
      window.WPBRArtesRenderer.render(document.createElement('canvas'), { theme: 'light', header: 'Community', subheader: '', dateText: '', timeText: '', title: 'Title', titleWeight: '400', description: '', venue: '', highlight: '', talks: Array.from({ length: count }, (_, i) => ({ title: `Talk ${i}`, speaker: `Speaker ${i}`, photo: null })), sponsors: [], landmark: null }, format);
    }
  });
});

test('long unbroken words and URLs wrap inside the artwork in every format', async ({ page }) => {
  const results = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    const long = { latin: 'W'.repeat(200), url: 'https://example.com/' + 'a-very-long-path/'.repeat(10), unicode: 'Ç'.repeat(60) + '😀'.repeat(40) };
    const out = [];
    for (const format of window.wpbrArtes.formats) for (const [name, text] of Object.entries(long)) {
      const result = window.WPBRArtesRenderer.render(document.createElement('canvas'), {
        theme: 'light', header: 'Community', subheader: '', dateText: '', timeText: '', titleWeight: '700',
        title: text.slice(0, 90), description: text, venue: text.slice(0, 140), highlight: text.slice(0, 60),
        talks: [{ title: text.slice(0, 80), speaker: text.slice(0, 60), photo: null }], sponsors: [], landmark: null,
      }, format);
      out.push({ format: format.id, name, overflowX: result.overflowX });
    }
    return out;
  });
  expect(results.filter((r) => r.overflowX)).toEqual([]);
});

test('a single long word in the description is not reported as overflow', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await window.WPBRArtesRenderer.ready();
    return window.WPBRArtesRenderer.render(document.createElement('canvas'), { theme: 'light', header: 'Community', subheader: '', dateText: '', timeText: '', title: 'Title', titleWeight: '400', description: 'W'.repeat(200), venue: '', highlight: '', talks: [], sponsors: [], landmark: null }, window.wpbrArtes.formats[0]);
  });
  expect(result).toMatchObject({ overflow: false, overflowX: false });
});

test('translations load with the plugin text domain', async ({ page }) => {
  await page.goto(`${site.serverUrl}/?wpbr_lang=pt_BR`);
  await expect(page.getByLabel('Cidade')).toBeVisible();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
});

test('pages with the old shortcode still show the generator', async ({ page }) => {
  await page.goto(`${site.serverUrl}/legacy-shortcode/?wpbr_lang=en_US`);
  await expect(page.locator('#wpbr-artes-form')).toBeVisible();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
});

test('optional groups start closed and open when they have content', async ({ page }) => {
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  await expect(page.getByLabel('Description')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add logo' })).toBeHidden();
  await expect(page.getByLabel('Meetup title (theme)')).toBeVisible();
  await page.locator('#wpbr-optional > summary').focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Description').fill('A friendly event');
  await page.locator('#wpbr-group-sponsors > summary').click();
  await page.getByRole('button', { name: 'Add logo' }).click();
  await expect.poll(async () => (await saved(page))?.sponsors?.length).toBe(1);
  await page.reload();
  await expect(page.getByLabel('Description')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add logo' })).toBeVisible();
});

test('artwork, formats and download fit on a desktop screen and stay there', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 600));
  for (const selector of ['#wpbr-canvas', '#wpbr-formats', '#wpbr-download']) {
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
  }
});

test('on a phone the form starts on the first screen and the artwork stays pinned', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel('City')).toBeInViewport({ ratio: 1 });
  const canvas = page.locator('#wpbr-canvas');
  for (const format of ['meetup', 'status']) {
    await page.locator(`[data-format="${format}"]`).click();
    await page.getByLabel('Registration link').scrollIntoViewIfNeeded();
    await expect(canvas).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('the generator page loads no icon font and no theme fonts', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  expect(requests.filter((url) => /dashicons|\/themes\/.*\.woff2?/.test(url))).toEqual([]);
});

test('a second time zone alone opens the optional group', async ({ page }) => {
  await page.getByLabel('TZ', { exact: true }).last().fill('WEST');
  await expect.poll(async () => (await saved(page))?.tz2).toBe('WEST');
  await page.reload();
  await expect(page.locator('#wpbr-tz2')).toBeVisible();
});

test('a title style set by a browser agent is shown in the form', async ({ page }) => {
  await page.addInitScript(() => {
    window.agentTools = {};
    Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool: (tool) => { window.agentTools[tool.name] = tool; } } });
  });
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  const bold = page.locator('label:has([data-field="titleWeight"][value="700"])');
  await expect(bold).toBeHidden();
  await page.evaluate(() => window.agentTools.configure_artwork.execute({ titleWeight: '700' }));
  await expect(bold).toBeVisible();
});

test('download can be reached while editing on a short desktop screen', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  for (const language of ['en_US', 'pt_BR', 'es_ES']) {
    await page.goto(`${site.serverUrl}/?wpbr_lang=${language}`);
    await expect(page.locator('#wpbr-size')).not.toBeEmpty();
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(page.locator('#wpbr-download')).toBeInViewport({ ratio: 1 });
  }
});

test('images are restored when a cached page still has the markup without groups', async ({ page }) => {
  await page.evaluate(async ({ key, photo }) => {
    localStorage.setItem(key, JSON.stringify({ version: 2, title: 'Kept', imagesToken: 'token', talks: [{ title: 'Talk', speaker: 'Ana' }] }));
    await new Promise((resolve, reject) => {
      const open = indexedDB.open('wpbr-artes', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('drafts');
      open.onerror = reject;
      open.onsuccess = () => {
        const tx = open.result.transaction('drafts', 'readwrite');
        tx.objectStore('drafts').put({ token: 'token', watermark: '', photos: [photo], logos: [] }, 'images');
        tx.oncomplete = () => { open.result.close(); resolve(); };
      };
    });
  }, { key, photo: `data:image/png;base64,${png.toString('base64')}` });
  await page.route(`${site.serverUrl}/?wpbr_lang=en_US`, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/ id="wpbr-(optional|group-talks|group-sponsors)"/g, '');
    await route.fulfill({ response, body });
  });
  await page.goto(`${site.serverUrl}/?wpbr_lang=en_US`);
  await expect(page.locator('#wpbr-optional')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change photo for talk 1' })).toBeAttached();
});

test('the artwork never covers the formats while scrolling to the end on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-format="quadrado"]').click();
  const gaps = await page.evaluate(async () => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const found = [];
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 100) {
      window.scrollTo(0, y);
      await new Promise(requestAnimationFrame);
      found.push(box('#wpbr-formats').top - box('#wpbr-canvas').bottom);
    }
    return found;
  });
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
});

test('format labels fit their buttons, even in a very narrow column', async ({ page }) => {
  for (const width of [200, 240, 280, 320, 390]) {
    await page.locator('.wpbr-artes').evaluate((element, value) => { element.style.width = `${value}px`; }, width);
    const outside = await page.locator('#wpbr-formats').evaluate((picker) => {
      const edge = picker.getBoundingClientRect().right;
      return [...picker.querySelectorAll('button')].filter((button) => {
        const range = document.createRange();
        range.selectNodeContents(button.querySelector('strong'));
        const label = range.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        return box.right > edge + 0.5 || label.left < box.left - 0.5 || label.right > box.right + 0.5;
      }).map((button) => button.textContent);
    });
    expect(outside, `at ${width}px`).toEqual([]);
  }
});

test('manual header survives language switch while automatic subheader updates', async ({ page }) => {
  await page.getByLabel('Next to the logo, first line').fill('Manual community');
  await page.getByLabel('Edition number').fill('13');
  await expect.poll(async () => (await saved(page))?.edition).toBe('13');
  await Promise.all([
    page.waitForURL('**/?wpbr_lang=pt_BR'),
    page.selectOption('#wpbr-language', 'pt_BR'),
  ]);
  await expect(page.locator('#wpbr-header')).toHaveValue('Manual community');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('#13 Presencial');
});

test('migrates a v1.3 custom header to the second line', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({
    city: 'belo-horizonte',
    header: 'Custom old event',
    title: 'Keep my title',
    auto: { header: false },
  })), key);
  await page.reload();
  await expect(page.locator('#wpbr-header')).toHaveValue('Belo Horizonte WordPress Community');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('Custom old event');
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('Keep my title');
  await page.getByLabel('Meetup title (theme)').fill('Keep my title!');
  await expect.poll(async () => (await saved(page))?.version).toBe(2);
  expect((await saved(page)).auto.subheader).toBe(false);
  await page.reload();
  await expect(page.locator('#wpbr-subheader')).toHaveValue('Custom old event');
});

test('city search updates landmark, mode, timezone and header', async ({ page }) => {
  const city = page.locator('#wpbr-city');
  await city.fill('Curitiba');
  await city.blur();
  await expect(page.locator('#wpbr-landmark')).toHaveValue('jardim-botanico');
  await expect(page.locator('#wpbr-header')).toHaveValue('Curitiba WordPress Community');
  await expect(page.locator('[data-field="mode"][value="presencial"]')).toBeChecked();

  await city.fill('Brazil');
  await city.blur();
  await expect(page.locator('[data-field="mode"][value="online"]')).toBeChecked();
  await expect(page.locator('#wpbr-venue')).toBeHidden();

  await city.fill('Joinville');
  await city.blur();
  await expect(page.locator('#wpbr-landmark')).toHaveValue('cidade');
  await expect(page.locator('#wpbr-header')).toHaveValue('Joinville WordPress Community');

  await expect(page.locator('#wpbr-tz')).toHaveValue('BRT');
  await city.fill('Rio Branco');
  await city.blur();
  await expect(page.locator('#wpbr-tz')).toHaveValue('ACT');
  await expect(city).toHaveValue('Rio Branco – AC');
});

test('custom landmark toggles the watermark upload control', async ({ page }) => {
  const watermark = page.locator('#wpbr-watermark');
  await expect(watermark).toBeHidden();
  await page.locator('#wpbr-landmark').selectOption('custom');
  await expect(watermark).toBeVisible();
  await page.locator('#wpbr-landmark').selectOption('');
  await expect(watermark).toBeHidden();
});

test('talks and sponsors can be added, reordered and removed, updating announcements', async ({ page }) => {
  await page.getByLabel('City').fill('Curitiba');
  await page.getByLabel('Meetup title (theme)').fill('Cleanup Verification Meetup');
  await page.getByLabel('Date').fill('2026-11-12');
  await page.getByLabel('Time', { exact: true }).fill('19:00');
  await page.getByLabel('Venue and address').fill('Community Hall');
  await page.getByLabel('Registration link').fill('https://example.com/rsvp');

  await page.locator('#wpbr-talks [data-key="title"]').first().fill('First talk');
  await page.locator('#wpbr-talks [data-key="speaker"]').first().fill('Ana');
  await page.getByRole('button', { name: 'Add talk' }).click();
  await expect(page.locator('#wpbr-talks [data-key="title"]').nth(1)).toBeFocused();
  await page.locator('#wpbr-talks [data-key="title"]').nth(1).fill('Second talk');
  await page.locator('#wpbr-talks [data-key="speaker"]').nth(1).fill('Bruno');
  await page.locator('#wpbr-talks .wpbr-item').nth(1).locator('[data-action="up"]').click();
  await expect(page.locator('#wpbr-talks [data-key="title"]').first()).toHaveValue('Second talk');

  await page.getByRole('button', { name: 'Add logo' }).click();
  await page.locator('#wpbr-sponsors [data-key="name"]').first().fill('Example Agency');

  const items = page.locator('#wpbr-copy-list .wpbr-copy__item');
  await expect(items).toHaveCount(6);
  for (let i = 0; i < 6; i++) {
    await expect(items.nth(i).locator('.wpbr-copy__badge')).toBeHidden();
  }
  await items.first().locator('summary').click();
  await expect(items.first().locator('.wpbr-copy__text')).toHaveValue(/Second talk/);
  await expect(items.first().locator('.wpbr-copy__text')).toHaveValue(/Example Agency/);

  await page.locator('#wpbr-talks .wpbr-item').first().locator('[data-action="remove"]').click();
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(1);
});

test('start over resets the form and clears saved state', async ({ page }) => {
  await page.getByLabel('Meetup title (theme)').fill('Temporary title');
  await expect.poll(async () => (await saved(page))?.title).toBe('Temporary title');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#wpbr-reset').click();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('');
  await expect.poll(async () => (await saved(page))).toBeNull();
});

test('both manual header lines survive a language switch', async ({ page }) => {
  await page.locator('#wpbr-header').fill('Custom community');
  await page.locator('#wpbr-subheader').fill('Special edition');
  await expect.poll(async () => (await saved(page))?.auto).toEqual({ header: false, subheader: false });
  await Promise.all([
    page.waitForURL('**/?wpbr_lang=pt_BR'),
    page.selectOption('#wpbr-language', 'pt_BR'),
  ]);
  await expect(page.locator('#wpbr-header')).toHaveValue('Custom community');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('Special edition');
});

test('changing the event type updates the automatic second line only', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({
    header: 'Manual community', subheader: 'Previous auto', edition: '12', mode: 'online', auto: { header: false, subheader: true },
  })), key);
  await page.reload();
  await expect(page.locator('#wpbr-subheader')).toHaveValue('#12 Online');
  await page.locator('[data-field="mode"][value="presencial"]').check();
  await expect(page.locator('#wpbr-subheader')).toHaveValue('#12 In person');
  await expect(page.locator('#wpbr-header')).toHaveValue('Manual community');
});

test('changing the city updates the automatic first line only', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({
    city: 'belo-horizonte', header: 'Previous auto', subheader: 'Manual event', auto: { header: true, subheader: false },
  })), key);
  await page.reload();
  await expect(page.locator('#wpbr-header')).toHaveValue('Belo Horizonte WordPress Community');
  await page.locator('#wpbr-city').fill('Joinville');
  await expect(page.locator('#wpbr-header')).toHaveValue('Joinville WordPress Community');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('Manual event');
});

test('migrates a v1.3 generated header and title to the automatic lines', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({
    city: 'belo-horizonte', header: 'Meetup Presencial', title: 'Old generated title', auto: { header: true, title: true },
  })), key);
  await page.reload();
  await expect(page.locator('#wpbr-header')).toHaveValue('Belo Horizonte WordPress Community');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('In person');
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('');
});

test('keyboard focus never hides under the pinned artwork on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/?wpbr_lang=en_US', '/legacy-shortcode/']) {
    await page.goto(`${site.serverUrl}${path}`);
    await expect(page.locator('#wpbr-size')).not.toBeEmpty();
    await openGroups(page);
    for (const [start, press] of [['#wpbr-city', 'Tab'], ['#wpbr-pending button >> nth=0', 'Shift+Tab']]) {
      await page.locator(start).focus();
      const visited = [];
      for (let i = 0; i < 45; i++) {
        await page.keyboard.press(press);
        const focused = await page.evaluate(async () => {
          // The page moves one frame after the focus.
          for (let frame = 0; frame < 3; frame++) { await new Promise(requestAnimationFrame); }
          const el = document.activeElement;
          const pinned = document.querySelector('.wpbr-canvas-wrap').getBoundingClientRect();
          const inside = !!el.closest('.wpbr-artes__layout');
          return { inside, name: el.id || el.name || el.className, covered: inside && el.getBoundingClientRect().top < pinned.bottom };
        });
        if (!focused.inside) break;
        visited.push(focused);
      }
      expect(visited.length, `${path} ${press}`).toBeGreaterThan(15);
      expect(visited.filter((item) => item.covered), `${path} ${press}`).toEqual([]);
    }
  }
});

test('the artwork colors switch shows a white focus ring on the blue stage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#wpbr-reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-field="theme"][value="light"]')).toBeFocused();
  const control = page.locator('.wpbr-theme-field .wpbr-segmented');
  await expect(control).toHaveCSS('outline', 'rgb(255, 255, 255) solid 3px');
  await expect(control).toHaveCSS('outline-offset', '3px');
});

test('the default highlight does not open the optional group after a language switch', async ({ page }) => {
  const title = page.locator('#wpbr-title');
  await title.fill('Only a title');
  await expect.poll(async () => (await saved(page))?.title).toBe('Only a title');
  for (const language of ['pt_BR', 'es_ES', 'en_US']) {
    await page.goto(`${site.serverUrl}/?wpbr_lang=${language}`);
    await expect(title).toHaveValue('Only a title');
    await expect(page.locator('#wpbr-highlight')).toHaveValue('Free event');
    await expect(page.locator('#wpbr-optional')).not.toHaveAttribute('open');
  }
});

test('browser agents only open the groups they change', async ({ page }) => {
  await page.addInitScript(() => {
    window.agentTools = {};
    Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool: (tool) => { window.agentTools[tool.name] = tool; } } });
  });
  await page.reload();
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  const run = (name, args) => page.evaluate(([tool, input]) => window.agentTools[tool].execute(input), [name, args]);
  const talks = page.locator('#wpbr-group-talks');
  const sponsors = page.locator('#wpbr-group-sponsors');
  await talks.locator('> summary').click();
  await expect(talks).not.toHaveAttribute('open');
  // Optional fields sent with the value they already have are not changes.
  expect(await run('configure_artwork', { theme: 'dark', titleWeight: '400' })).toEqual({ status: 'updated' });
  expect(await run('update_event', { title: 'Set by an agent', edition: '', header: '' })).toEqual({ status: 'updated' });
  await expect(page.locator('#wpbr-title')).toHaveValue('Set by an agent');
  await expect(page.locator('[data-field="theme"][value="dark"]')).toBeChecked();
  await run('edit_artwork_items', { changes: [{ kind: 'sponsor', action: 'add', name: 'Example Agency' }] });
  await expect(sponsors).toHaveAttribute('open');
  await expect(talks).not.toHaveAttribute('open');
  await expect(page.locator('#wpbr-optional')).not.toHaveAttribute('open');
  await run('edit_artwork_items', { changes: [{ kind: 'talk', action: 'add', title: 'New talk', speaker: 'Ana' }] });
  await expect(talks).toHaveAttribute('open');
});

/** Clicks the middle of a part of the artwork, as the renderer reports it. */
async function clickArtwork(page, field, index) {
  const point = await page.evaluate(([field, index]) => new Promise((resolve) => {
    const renderer = window.WPBRArtesRenderer;
    const original = renderer.render;
    renderer.render = (canvas, ...rest) => {
      const result = original(canvas, ...rest);
      const area = result.areas.find((item) => item.field === field && item.index === index);
      renderer.render = original;
      canvas.scrollIntoView({ block: 'nearest' });
      const box = canvas.getBoundingClientRect();
      const scale = box.width / canvas.width;
      // The "+" covers the end of the title, so aim at its first third.
      resolve({ x: box.left + (area.x + area.w / 3) * scale, y: box.top + (area.y + area.h / 2) * scale });
      return result;
    };
    // Any change draws the preview again.
    document.querySelector('[data-field="tz"]').dispatchEvent(new Event('input', { bubbles: true }));
  }), [field, index]);
  await page.mouse.click(point.x, point.y);
}

test('the first visit has no city and lists what is missing, each item leading to its field', async ({ page }) => {
  await expect(page.getByLabel('City')).toHaveValue('');
  await expect(page.locator('#wpbr-header')).toHaveValue('WordPress Community');
  const items = page.locator('#wpbr-pending button');
  await expect(items).toHaveText(['City', 'Date', 'Time', 'Venue and address', 'Registration link', 'Talk 1']);
  await expect(page.locator('.wpbr-copy__badge:visible')).toHaveCount(0);

  await page.locator('#wpbr-group-talks').evaluate((group) => { group.open = false; });
  await items.last().click();
  await expect(page.locator('#wpbr-talks [data-key="title"]')).toBeFocused();
  await items.first().click();
  await expect(page.getByLabel('City')).toBeFocused();

  await fillEssentials(page);
  await expect(page.locator('#wpbr-pending')).toBeHidden();
  await expect(page.locator('.wpbr-copy__badge:visible')).toHaveCount(0);
});

test('the sample talk is never announced as a real one, in any language', async ({ page }) => {
  const text = page.locator('.wpbr-copy__text').first();
  await expect(text).toHaveValue(/• \[talk title\] — with \[speaker name\]/);
  await expect(text).not.toHaveValue(/Getting started|Speaker name/);
  // A draft started in English keeps the English sample after a language switch.
  await page.getByLabel('Meetup title (theme)').fill('Behind the scenes');
  await expect.poll(async () => (await saved(page))?.title).toBe('Behind the scenes');
  await page.goto(`${site.serverUrl}/?wpbr_lang=pt_BR`);
  await expect(text).toHaveValue(/• \[título da palestra\] — com \[nome da pessoa\]/);
  // The first key typed replaces the sample.
  await page.locator('#wpbr-talks [data-key="title"]').click();
  await page.keyboard.type('Blocos');
  await expect(page.locator('#wpbr-talks [data-key="title"]')).toHaveValue('Blocos');
  await expect(text).toHaveValue(/• Blocos — com \[nome da pessoa\]/);
});

test('clicking a part of the artwork opens its field and outlines it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fillEssentials(page);
  await page.getByLabel('Description').fill('A friendly event');
  await page.locator('details.wpbr-group').evaluateAll((groups) => groups.forEach((group) => { group.open = false; }));
  const spot = page.locator('.wpbr-spot');
  for (const [field, target, index] of [
    ['header', '#wpbr-city'], ['date', '#wpbr-date'], ['time', '#wpbr-time'], ['title', '#wpbr-title'],
    ['description', '#wpbr-description'], ['highlight', '#wpbr-highlight'], ['landmark', '#wpbr-landmark'],
    ['talk', '#wpbr-talks [data-key="title"]', 0], ['photo', '#wpbr-talks .wpbr-photo__button', 0],
  ]) {
    await clickArtwork(page, field, index);
    await expect(page.locator(target), field).toBeFocused();
    await expect(page.locator(target), field).toBeInViewport();
    await expect(spot, field).toBeVisible();
  }
  // Header lines typed by hand lead to their own fields.
  await page.locator('#wpbr-header').fill('Custom community');
  await clickArtwork(page, 'header');
  await expect(page.locator('#wpbr-header')).toBeFocused();
  // The "+" adds a talk, but not while an empty one is waiting.
  await clickArtwork(page, 'add');
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(2);
  await clickArtwork(page, 'add');
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(2);
  await expect(page.locator('#wpbr-talks [data-key="title"]').nth(1)).toBeFocused();
  await page.locator('#wpbr-link').focus();
  await expect(spot).toBeHidden();
});

test('downloading shows what is missing once, then confirms and offers the matching text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const button = page.locator('#wpbr-download');
  const check = page.locator('#wpbr-check');
  await button.click();
  await expect(check).toBeVisible();
  await expect(check.locator('.wpbr-chip')).toHaveText(['City', 'Meetup title (theme)', 'Date', 'Time', 'Talk 1']);
  await check.getByRole('button', { name: 'Date' }).click();
  await expect(check).toBeHidden();
  await expect(page.getByLabel('Date')).toBeFocused();

  await button.click();
  const first = page.waitForEvent('download');
  await check.getByRole('button', { name: 'Download anyway' }).click();
  expect((await first).suggestedFilename()).toBe('meetup-wp-meetup.png');
  const done = page.locator('#wpbr-done');
  await expect(done.getByRole('status')).toHaveText('Artwork downloaded.');

  // Not asked again about the same parts.
  await page.locator('[data-format="quadrado"]').click();
  await expect(done.getByRole('status')).toBeEmpty();
  const second = page.waitForEvent('download');
  await button.click();
  await second;
  await expect(done.locator('.wpbr-chip')).toHaveText(['Instagram', 'Facebook', 'WhatsApp']);
  await done.getByRole('button', { name: 'WhatsApp' }).click();
  await expect(done.getByRole('status')).toHaveText('Text copied! Parts [in brackets] still need to be filled in.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('📣 *');
});

test('downloads every format and points to the texts', async ({ page }) => {
  await fillEssentials(page);
  const files = [];
  page.on('download', (download) => files.push(download.suggestedFilename()));
  await page.locator('#wpbr-download-all').click();
  await expect(page.locator('#wpbr-done').getByRole('status')).toHaveText('7 artworks downloaded.', { timeout: 20000 });
  expect(new Set(files).size).toBe(7);
  await page.getByRole('button', { name: 'See the announcement texts' }).click();
  await expect(page.locator('.wpbr-copy__item summary').first()).toBeFocused();
});

test('typing replaces the chosen city and keeps the event type picked by hand', async ({ page }) => {
  const city = page.getByLabel('City');
  await city.fill('Belo Horizonte');
  await city.blur();
  await expect(city).toHaveValue('Belo Horizonte – MG');
  await page.locator('[data-field="mode"][value="online"]').check();
  await city.click();
  await page.keyboard.type('Curitiba');
  await city.blur();
  await expect(city).toHaveValue('Curitiba – PR');
  await expect(page.locator('[data-field="mode"][value="online"]')).toBeChecked();
});

test('a draft from before the event type was tracked keeps its choice', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 2, city: 'curitiba', mode: 'online' })), key);
  await page.reload();
  await page.getByLabel('City').fill('Belo Horizonte');
  await expect(page.locator('[data-field="mode"][value="online"]')).toBeChecked();
});

test('a removed talk or supporter can be brought back', async ({ page }) => {
  await page.locator('#wpbr-talks [data-key="title"]').fill('Blocks');
  await page.locator('#wpbr-talks [data-key="speaker"]').fill('Ana');
  await page.getByRole('button', { name: 'Add talk' }).click();
  await page.locator('#wpbr-talks [data-action="remove"]').first().click();
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(1);
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeFocused();
  await expect(undo).toHaveAccessibleDescription('Talk 1 removed.');
  await page.keyboard.press('Enter');
  await expect(page.locator('#wpbr-talks [data-key="title"]').first()).toHaveValue('Blocks');
  await expect(page.locator('#wpbr-talks [data-key="title"]').first()).toBeFocused();
  await expect(undo).toBeHidden();
  // Moving a talk keeps the focus on it.
  await page.locator('#wpbr-talks [data-action="down"]').first().click();
  await expect(page.locator('#wpbr-talks .wpbr-item').nth(1).locator('[data-action="up"]')).toBeFocused();
});

test('a new event keeps the community and clears the event', async ({ page }) => {
  await fillEssentials(page);
  await page.getByLabel('Edition number').fill('18');
  await page.getByRole('button', { name: 'Add logo' }).click();
  await page.locator('#wpbr-sponsors [data-key="name"]').fill('Example Agency');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'New event for the same community' }).click();
  await expect(page.getByLabel('Meetup title (theme)')).toBeFocused();
  await expect(page.getByLabel('Meetup title (theme)')).toHaveValue('');
  await expect(page.getByLabel('Date')).toHaveValue('');
  await expect(page.getByLabel('Registration link')).toHaveValue('');
  await expect(page.getByLabel('City')).toHaveValue('Curitiba – PR');
  await expect(page.getByLabel('Venue and address')).toHaveValue('Community Hall');
  await expect(page.locator('#wpbr-subheader')).toHaveValue('#19 In person');
  await expect(page.locator('#wpbr-sponsors [data-key="name"]')).toHaveValue('Example Agency');
  await expect.poll(async () => (await saved(page))?.edition).toBe('19');
});

test('warns about a date in the past, but not while the year is being typed', async ({ page }) => {
  const warning = page.locator('#wpbr-date-warning');
  await page.getByLabel('Date').fill('0202-03-10');
  await expect(warning).toBeEmpty();
  await page.getByLabel('Date').fill('2020-03-10');
  await expect(warning).toHaveText('This date has already passed.');
  await page.getByLabel('Date').fill('2099-03-10');
  await expect(warning).toBeEmpty();
});

test('on a phone the download bar follows the form without covering the focused field', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fillEssentials(page);
  const bar = page.locator('#wpbr-bar');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar).toBeInViewport({ ratio: 1 });
  await page.locator('#wpbr-city').focus();
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const covered = await page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect();
      if (!document.activeElement.closest('#wpbr-artes-form') || document.activeElement.closest('#wpbr-bar')) return '';
      const bottom = document.querySelector('#wpbr-bar').getBoundingClientRect().top;
      const top = document.querySelector('.wpbr-canvas-wrap').getBoundingClientRect().bottom;
      return box.top < top - 1 || box.bottom > bottom + 1 ? `${document.activeElement.id || document.activeElement.className} ${box.top}-${box.bottom} in ${top}-${bottom}` : '';
    });
    expect(covered).toBe('');
  }
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#wpbr-bar-download').click();
  await downloadPromise;
  await expect(page.locator('#wpbr-bar-done').getByRole('status')).toHaveText('Artwork downloaded.');
  // At the end of the form the bar gives way to the full controls.
  await page.locator('#wpbr-download').scrollIntoViewIfNeeded();
  await expect(bar).not.toBeInViewport();
});

test('a touch screen can share the PNG, and falls back to a download', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.shared = [];
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => {
      if (window.refuse) throw new DOMException('Refused', window.refuse);
      window.shared.push(files[0].name);
    };
  });
  await page.goto(`${site.serverUrl}/?wpbr_lang=en_US`);
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  await fillEssentials(page);
  const share = page.locator('#wpbr-bar [data-share]');
  const status = page.locator('#wpbr-bar-done').getByRole('status');
  await share.tap();
  await expect(status).toHaveText('Artwork shared.');
  expect(await page.evaluate(() => window.shared)).toEqual(['meetup-wp-curitiba-2027-03-10-meetup.png']);
  await page.evaluate(() => { window.refuse = 'AbortError'; });
  await page.locator('#wpbr-title').fill('Another title');
  await share.tap();
  await expect(share).toBeEnabled();
  await expect(status).toBeEmpty();
  await page.evaluate(() => { window.refuse = 'NotAllowedError'; });
  const download = page.waitForEvent('download');
  await share.tap();
  await download;
  await expect(status).toHaveText('Artwork downloaded.');
  await context.close();
});

test('header tools never overlap the name on a very narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const language of ['en_US', 'pt_BR', 'es_ES']) {
    await page.goto(`${site.serverUrl}/?wpbr_lang=${language}`);
    const gap = await page.evaluate(() => {
      // What an administrator sees.
      const link = Object.assign(document.createElement('a'), { className: 'wpbr-topbar__link', href: '#', textContent: 'Dashboard' });
      document.querySelector('.wpbr-topbar__tools').append(link);
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.wpbr-topbar__title'));
      const name = range.getBoundingClientRect();
      const tools = document.querySelector('.wpbr-topbar__tools').getBoundingClientRect();
      return { apart: Math.max(tools.left - name.right, tools.top - name.bottom), scrolls: document.documentElement.scrollWidth > window.innerWidth };
    });
    expect(gap.apart, language).toBeGreaterThanOrEqual(8);
    expect(gap.scrolls, language).toBe(false);
  }
});
