const { test, expect } = require('@playwright/test');
const { startPlayground } = require('./playground');

const key = 'wpbr-artes-state-v1';
const [major, minor] = (process.env.WP_VERSION || '6.5.14').split('.').map(Number);
const hasAbilities = major > 6 || (major === 6 && minor >= 9);
// Always ahead, so create-event never warns about it.
const soon = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const event = {
  city: 'São Paulo', title: 'Blocks & themes: 100% + more', date: soon, time: '19:00', edition: '7',
  venue: 'Rua Exemplo, 123', showVenue: true, link: 'https://example.com/rsvp?a=1&b=2', theme: 'dark',
  talks: [{ title: 'Intro', speaker: 'Ana' }, { title: 'Temas', speaker: 'João' }], sponsors: ['Agência & Cia'],
};
let site;

test.beforeAll(async () => { site = await startPlayground(); });
test.afterAll(async () => { await site?.close(); });

const runUrl = (name) => `${site.serverUrl}/index.php?rest_route=/wp-abilities/v1/abilities/event-artwork-generator/${name}/run`;
const create = (request, input) => request.post(runUrl('create-event'), { data: { input } });

test('an event link fills the generator once and asks before replacing a draft', async ({ page }) => {
  const link = (title) => `${site.serverUrl}/?wpbr_lang=en_US#event?city=curitiba&title=${title}&date=2027-03-10&time=19:00&format=retrato&talkTitle=Intro&talkSpeaker=Ana`;
  const title = page.getByLabel('Meetup title (theme)');
  await page.goto(link('First'));
  await expect(title).toHaveValue('First');
  await expect(page.locator('#wpbr-landmark')).toHaveValue('jardim-botanico');
  await expect(page.locator('#wpbr-highlight')).toHaveValue('');
  await expect(page.locator('#wpbr-size')).toContainText('1080 × 1350');
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(1);
  await expect(page.locator('#wpbr-optional')).not.toHaveAttribute('open');
  await expect(page.locator('#wpbr-group-sponsors')).not.toHaveAttribute('open');
  expect(page.url()).not.toContain('#event');
  await title.fill('Edited');
  await page.reload();
  await expect(title).toHaveValue('Edited');

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.goto(link('Second'));
  await expect(page.locator('#wpbr-size')).not.toBeEmpty();
  await expect(title).toHaveValue('Edited');

  page.once('dialog', (dialog) => dialog.accept());
  await page.goto(link('Third'));
  await expect(title).toHaveValue('Third');
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).title, key)).toBe('Third');
});

test('create-event returns a link that opens the generator filled in', async ({ page, request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const response = await create(request, event);
  const result = await response.json();
  expect(response.status(), JSON.stringify(result)).toBe(200);
  expect(result.known_city).toBe(true);
  expect(result.missing_fields).toEqual([]);

  await page.goto(result.url);
  await expect(page.locator('#wpbr-title')).toHaveValue(event.title);
  await expect(page.locator('#wpbr-landmark')).toHaveValue('masp');
  await expect(page.locator('#wpbr-link')).toHaveValue(event.link);
  await expect(page.locator('#wpbr-venue')).toHaveValue(event.venue);
  await expect(page.locator('[data-field=showVenue]')).toBeChecked();
  await expect(page.locator('input[name=wpbr-theme][value=dark]')).toBeChecked();
  await expect(page.locator('#wpbr-talks [data-key=speaker]').nth(1)).toHaveValue('João');
  await expect(page.locator('#wpbr-sponsors [data-key=name]')).toHaveValue('Agência & Cia');
  // The event has an edition and a supporter, so both groups open.
  await expect(page.locator('#wpbr-optional')).toHaveAttribute('open');
  await expect(page.locator('#wpbr-group-sponsors')).toHaveAttribute('open');
});

test('create-event opens the generator in the chosen format and language', async ({ page, request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const { url } = await (await create(request, { ...event, format: 'quadrado', language: 'pt_BR' })).json();
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.locator('#wpbr-title')).toHaveValue(event.title);
  await expect(page.locator('#wpbr-size')).toContainText('1080 × 1080');
});

test('create-event warns about a past date and an assumed time zone', async ({ request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const result = async (change) => (await create(request, { ...event, ...change })).json();
  expect((await result({})).warnings).toEqual([]);
  expect((await result({ date: '2020-03-10' })).warnings).toEqual(['past_date']);
  expect((await result({ date: new Date().toISOString().slice(0, 10) })).warnings).toEqual([]);
  expect(await result({ city: 'Lisboa' })).toMatchObject({ known_city: false, warnings: ['assumed_time_zone'] });
  expect((await result({ city: 'Lisboa', tz: 'WET' })).warnings).toEqual([]);
});

test('create-event recognizes a city however it is written', async ({ request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  for (const [city, id] of [['Curitiba – PR', 'curitiba'], ['curitiba/pr', 'curitiba'], ['Sao Paulo, SP', 'sao-paulo'], ['Brasil', 'brasil'], ['Brazil', 'brasil']]) {
    const result = await (await create(request, { ...event, city })).json();
    expect(result.known_city, city).toBe(true);
    expect(result.url, city).toContain(`#event?city=${id}&`);
  }
  for (const city of ['Curitiba, SP', '–']) {
    expect((await (await create(request, { ...event, city })).json()).known_city, city).toBe(false);
  }
});

test('create-event rejects invalid input', async ({ request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const code = async (change) => {
    const response = await create(request, { ...event, ...change });
    expect(response.status(), JSON.stringify(change)).toBe(400);
    return (await response.json()).code;
  };
  expect(await code({ date: '2027-02-30' })).toBe('wpbr_artes_invalid_date');
  expect(await code({ link: 'javascript:alert(1)' })).toBe('wpbr_artes_invalid_link');
  expect(await code({ landmark: 'nowhere' })).toBe('wpbr_artes_invalid_landmark');
  expect(await code({ format: 'poster' })).toBe('wpbr_artes_invalid_format');
  expect(await code({ language: 'fr_FR' })).toBe('ability_invalid_input');
  expect(await code({ title: ' ' })).toBe('wpbr_artes_missing_title');
  expect(await code({ time: '25:00' })).toBe('ability_invalid_input');
  expect(await code({ unknown: 'x' })).toBe('ability_invalid_input');
});

test('the catalogs can be listed and searched', async ({ request }) => {
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const all = await (await request.get(runUrl('list-cities'))).json();
  expect(all.length).toBeGreaterThan(10);
  const search = async (name, text) => (await request.get(`${runUrl(name)}&input[search]=${encodeURIComponent(text)}`)).json();
  const ids = async (name, text) => (await search(name, text)).map((item) => item.id);
  expect(await ids('list-cities', 'sao')).toEqual(['sao-carlos', 'sao-paulo']);
  expect(await ids('list-cities', 'SP')).toEqual(['barueri', 'campinas', 'sao-carlos', 'sao-paulo']);
  expect(await ids('list-cities', 'Curitiba – PR')).toEqual(['curitiba']);
  // The test site is in English; the names in the other languages are found too.
  expect(await ids('list-cities', 'Brasil')).toEqual(['brasil', 'brasilia']);
  for (const name of ['Sugarloaf', 'Pão de Açúcar', 'Pan de Azúcar', 'pao-de-acucar']) {
    expect(await ids('list-landmarks', name), name).toEqual(['pao-de-acucar']);
  }
  expect(await search('list-landmarks', 'masp')).toEqual([{ id: 'masp', name: 'MASP' }]);

  expect(await (await request.get(runUrl('list-formats'))).json()).toHaveLength(7);
  expect(await ids('list-formats', 'Instagram')).toEqual(['quadrado', 'retrato', 'status']);
  expect(await search('list-formats', 'LinkedIn')).toEqual([{ id: 'link', name: 'Facebook / LinkedIn', use: 'Link post', width: 1200, height: 630, networks: ['facebook', 'linkedin'] }]);
});

test('the WebMCP create_event tool uses the ability', async ({ page }) => {
  await page.addInitScript(() => {
    window.tools = {};
    Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool: async (tool) => { window.tools[tool.name] = tool; } } });
  });
  await page.goto(site.serverUrl);
  await expect.poll(() => page.evaluate(() => Object.keys(window.tools).length)).toBe(hasAbilities ? 9 : 8);
  test.skip(!hasAbilities, 'The Abilities API needs WordPress 6.9.');
  const run = (args) => page.evaluate((args) => window.tools.create_event.execute(args), args);
  // The generator is already open in a language, so the tool does not offer one.
  const fields = await page.evaluate(() => Object.keys(window.tools.create_event.inputSchema.properties));
  expect(fields).toContain('format');
  expect(fields).not.toContain('language');
  expect(await run({ ...event, format: 'x' })).toEqual({ status: 'created', known_city: true, warnings: [], missing_fields: [] });
  await expect(page.locator('#wpbr-size')).toContainText('1600 × 900');
  await expect(page.locator('#wpbr-title')).toHaveValue(event.title);
  await expect(page.locator('#wpbr-talks .wpbr-item')).toHaveCount(2);
  const next = { ...event, title: 'Another' };
  expect((await run(next)).code).toBe('DRAFT_EXISTS');
  expect((await run({ ...next, date: '2027-02-30', replace_draft: true })).error).toContain('does not exist');
  await expect(page.locator('#wpbr-title')).toHaveValue(event.title);
  expect((await run({ ...next, replace_draft: true })).status).toBe('created');
  await expect(page.locator('#wpbr-title')).toHaveValue('Another');
});
