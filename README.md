# Event Artwork Generator

[![Open in WordPress Playground](https://img.shields.io/badge/Open%20in-WordPress%20Playground-3858e9?logo=wordpress&logoColor=white)](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/wpbrasil/event-artwork-generator/playground/blueprint.json)

Standardized artwork and announcement texts for WordPress community meetups, ready for Meetup.com, Facebook, Instagram, LinkedIn, X and WhatsApp. Made by and for the WordPress community in Brazil, usable anywhere.

![Example artwork](.github/preview.png)

## Try it

Click **Open in WordPress Playground** above. A WordPress site opens in your browser with the generator as the front page. Nothing to install, and nothing you fill in leaves your browser.

To run it on your own computer:

```bash
tools/build-playground-bundle.sh
npx @wp-playground/cli server --blueprint=dist/event-artwork-generator-playground.zip
```

Or install the plugin on any WordPress 6.5+ site: download the zip from [Releases](https://github.com/wpbrasil/event-artwork-generator/releases) and upload it in **Plugins → Add New → Upload Plugin**. On activation the generator becomes the front page; deactivating restores the previous one.

## What organizers get

- A guided form: city (searchable), event type, date, time and time zone (plus an optional second time), meetup title, talks with speaker photos, venue and supporter logos.
- A live preview and PNG downloads in 7 formats: Meetup.com, Facebook event cover, link post, X, square, portrait and Status/Stories.
- Click any part of the artwork to go straight to its field. Before a download, the generator shows what is still missing.
- Light and dark artwork, with a local landmark silhouette or your own image as a watermark.
- Ready-to-copy announcement texts for each network, following its best practices, offered right after each download.
- Start the next event from the last one, keeping the city, venue and supporters.
- Portuguese, English and Spanish, following the browser language.

## Contributing

Contributions are welcome, especially from communities outside Brazil.

- **New city or landmark:** add the city to `includes/cities.php` and a single-color SVG to `assets/landmarks/`. See the FAQ in [`readme.txt`](readme.txt).
- **New language:** start from `languages/event-artwork-generator.pot`, add your translations to `tools/translations.py` and run `python3 tools/translations.py .`
- **Bugs and ideas:** open an issue.

### Automated checks

Requirements: Node.js 20.18 or newer, npm, PHP 7.4 or newer, and internet access to download the browser and WordPress. Run from the plugin directory:

```bash
npm ci
npx playwright install chromium
npm run lint
npm test
```

The tests start a disposable WordPress Playground server and copy the plugin into it; no existing WordPress site or Docker installation is used. By default they run WordPress 6.5.14 with PHP 7.4. To match the second CI configuration, run `WP_VERSION=7.1.4 PHP_VERSION=8.3 npm test`. Both versions are pinned in CI. The suite covers saved drafts, image controls, artwork rendering and downloads, and plugin activation and deactivation. On failure, Playwright saves traces and screenshots in `test-results/`; CI uploads the HTML report and results.

The suite also covers storage failures (images moved to IndexedDB when localStorage is full, and the warnings shown when nothing can be saved), recovery of malformed drafts, long unbroken words and many speakers in every format. When a test documents a known bug, mark it with `test.fail` and link the issue; Playwright reports an unexpected pass as a failure, so remove the annotation once the bug is fixed.

Build the distribution bundle with `tools/build-playground-bundle.sh`. Development dependencies, test fixtures, and reports are excluded from the plugin ZIP via `.distignore`.

## Português

Gerador de artes e textos de divulgação para meetups das comunidades WordPress. Clique em **Open in WordPress Playground** para usar no navegador; o gerador abre no idioma do seu navegador e dá para trocar no topo da página.

## License

GPL-2.0-or-later. Fonts: Inter, IBM Plex Sans and IBM Plex Mono, SIL Open Font License 1.1 (see `assets/fonts/`).

## Abilities and MCP

On WordPress 6.9+ the plugin registers four abilities, available over REST
(`wp-abilities/v1`) and, with the [MCP Adapter](https://github.com/WordPress/mcp-adapter)
plugin, to MCP clients:

| Ability | Purpose |
| --- | --- |
| `event-artwork-generator/list-cities` | Communities, with default landmark and time zone |
| `event-artwork-generator/list-landmarks` | Landmark silhouettes |
| `event-artwork-generator/list-formats` | Artwork sizes and the networks each one is for |
| `event-artwork-generator/create-event` | Validates an event and returns a link that opens the generator filled in |

`create-event` requires `city`, `title`, `date` and `time`. It stores nothing: the
event travels in the URL fragment, and the generator asks before replacing an
existing draft. The abilities need no login, like the generator itself.

- `format` chooses the format shown first, and `language` the language the link
  opens in (`pt_BR`, `en_US` or `es_ES`).
- `warnings` in the answer lists what to confirm with the user: `past_date`, or
  `assumed_time_zone` when the city is unknown and no `tz` was supplied.
- The lists accept a `search`: names in any of the three languages, a state code
  such as `SP`, or a network such as `instagram`.

```bash
curl -X POST https://example.com/wp-json/wp-abilities/v1/abilities/event-artwork-generator/create-event/run \
  -H 'Content-Type: application/json' \
  -d '{"input":{"city":"curitiba","title":"Block themes","date":"2027-03-10","time":"19:00"}}'
```

## Browser agent support

WebMCP-enabled browsers can inspect and update event details, manage talks and
sponsors, adjust artwork, request PNG downloads and read announcement drafts.
Local image selection stays with the user. Browsers without WebMCP keep the same
manual controls. See [tools, boundaries and verification](docs/webmcp/README.md).
