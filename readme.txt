=== Event Artwork Generator ===
Contributors: caiohferreiradev
Tags: meetup, community, events, social media, artwork
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.5.0
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Standardized artwork and announcement texts for WordPress community meetups, ready for Meetup.com, Facebook, Instagram, LinkedIn, X and WhatsApp.

== Description ==

Event Artwork Generator turns a WordPress site into a simple tool for meetup organizers. On activation, it creates a page with the generator, which can become the site front page in one click. Organizers fill in a guided form and download the artwork for each network, with no login and no design skills needed.

* Community city (searchable, any city works), with the silhouette of a local landmark in the background, or your own image as a watermark.
* Event type (in person or online), edition number, date, time and time zone (plus an optional second time, e.g. for another time zone), meetup title (theme) and description.
* Venue, optionally shown on the artwork.
* Talks with title, speaker name and photo, as many as you need.
* Supporter and sponsor logos.
* Light or dark artwork.
* Formats: Meetup.com (1920×1080), Facebook event cover (1920×1005), link post (1200×630), X (1600×900), square (1080×1080), portrait (1080×1350) and Status/Stories (1080×1920).

After downloading, the optional "Announcement texts" section offers a ready-made text for each network, filled with the form details and with a copy button. Each text follows its network: a hook on the first line, scannable essentials, one clear call to action, CamelCase hashtags, "link in bio" on Instagram, WhatsApp bold and the 280-character limit on X. Missing details show up [in brackets].

In browsers with WebMCP support, AI agents can fill in the event details, edit talks and sponsors, change the artwork, download it and read the announcement texts, using the same form. Choosing local images stays with the organizer.

The generator speaks Portuguese, English and Spanish. It follows the visitor's browser language and can be switched at the top of the page; the choice is kept in a cookie.

Everything happens in the browser: no image or text is sent to any server. What you fill in is saved in your own browser until you click "Start over".

The Inter and IBM Plex Mono fonts ship with the plugin (SIL Open Font License 1.1), so it also works offline.

The landmark list covers Brazilian WordPress communities. Any city can be typed in, and new cities, landmarks, formats and languages can be added with filters or contributions.

= Privacy =

All artwork rendering, image resizing and announcement text generation happen locally in your browser. No event details, speaker photos, sponsor logos or generated files are sent to any server or external service. Form drafts stay in your browser storage (`localStorage` and, when images are large, `IndexedDB`) until you click "Start over". Switching the generator language sets a single functional cookie (`wpbr_artes_lang`, `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS) to remember your language preference.

= Source code =

The complete, unminified source code and development tools are publicly available at [GitHub](https://github.com/wpbrasil/event-artwork-generator).

== Installation ==

= WordPress Playground =

No installation needed, it runs in the browser:

`https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/wpbrasil/event-artwork-generator/playground/blueprint.json`

To run it on your own computer without depending on GitHub, build the bundle with `tools/build-playground-bundle.sh` and run:

`npx @wp-playground/cli server --blueprint=dist/event-artwork-generator-playground.zip`

= Any WordPress site =

1. Upload the `event-artwork-generator` folder to `wp-content/plugins/`, or upload the zip in Plugins → Add New → Upload Plugin.
2. Activate the plugin. It creates the "Event Artwork Generator" page; your front page does not change.
3. To make the generator the front page, click "Use as front page" under the plugin name on the Plugins screen.
4. On deactivation, the previous front page is restored. The generator page itself is kept.

To show the generator on another page, add the `[event_artwork_generator]` shortcode (the old `[meetup_artwork_generator]` also works).

== Frequently Asked Questions ==

= My city is not in the list =

Type its name in the City field. To add it to the list, add the city to `includes/cities.php` and open a pull request.

= How do I add a landmark? =

1. Draw a single-color (black) SVG with the ground on the bottom edge and save it as `assets/landmarks/{id}.svg`. Include `width`, `height` and `viewBox` on the `<svg>`.
2. Register the `id` and name in `wpbr_artes_get_landmarks()` (`includes/cities.php`).
3. Use the `id` in the city's `landmark` field.

The generator paints the drawing in WordPress blue with a gradient, creating the shadow effect.

= Can I extend it without editing the plugin? =

Yes, with the `wpbr_artes_cities`, `wpbr_artes_landmarks`, `wpbr_artes_formats`, `wpbr_artes_languages` and `wpbr_artes_default_language` filters.

= How do I update or add translations? =

Source strings are in English. Translations live in `languages/*.l10n.php` (WordPress 6.5+ format) and are generated by `tools/translations.py`, which also reports missing strings: `python3 tools/translations.py .` Translators can start from `languages/event-artwork-generator.pot`.

== Changelog ==

= 1.5.0 =
* Activation no longer changes the site front page. It creates the generator page, and the new "Use as front page" link on the Plugins screen makes it the front page.
* Network activation, deactivation and uninstall reach every site, not only the first 100.
* Optional second time and time zone, shown below the first time on the artwork in the same style (e.g. 14:00 BRT / 17:00 WEST).
* Easier to read: texts below the title get a soft outline in the background color, so they stand out over the dots and the landmark.
* Subtler background dots, with a smoother fade.
* The title keeps the same size whether or not the footer highlight is filled in.
* A title that almost fits on one line fewer shrinks slightly to save that line.
* The two lines next to the logo keep what the organizer typed, including when left empty, and no longer change when unrelated fields are edited.
* Custom header lines survive a reload, and drafts saved by older versions are migrated correctly.
* Changes are saved right away when the page is closed or reloaded.
* When the browser runs out of room for the images, they are kept in IndexedDB instead of being dropped. If even that fails, a persistent notice says exactly which images (or the whole draft) will be lost, and the browser asks before leaving the page.
* A damaged saved draft no longer breaks the generator: valid fields are kept, the rest is reset, and a notice says so.
* Many speakers no longer break the artwork: in landscape formats the photos wrap into rows, and the "too long" warning appears when they don't fit.
* Long words and URLs wrap at the edge instead of being cut off, and text past the side edge counts as overflow.
* The photo and logo buttons keep an accessible name after an image is uploaded, e.g. "Change photo for talk 1".
* The X text includes the time zone for online events.
* Invalid language parameters in the URL or cookie no longer cause a fatal error.
* WebMCP support: browser agents can edit the event, talks, sponsors and artwork, download PNGs and read the announcement texts.
* Automated tests: Playwright and WordPress Playground end-to-end tests, syntax checks and a GitHub Actions workflow.
* `tools/serve-playground.sh` serves a local Playground on a fixed port.
* Renamed to Event Artwork Generator: plugin folder and main file `event-artwork-generator`, the same text domain, and the `[event_artwork_generator]` shortcode. Pages with the old `[meetup_artwork_generator]` shortcode keep working, and the generator page and settings carry over.
* The "Open in WordPress Playground" link works again: it installs a zip built on every push to main (published to the `playground` branch) instead of fetching the repository through git.

= 1.4.0 =
* The top left of the artwork shows the WordPress logo with two lines and no box: the community name and the edition and event type (e.g. "#18 In person"). Both are filled in automatically and editable.
* Edition number field.
* Examples inside every text field to guide organizers.

= 1.3.0 =
* Playground blueprints: GitHub link, self-contained bundle and WordPress.org preview.
* Language detected from the browser.
* Editable time zone, for communities anywhere.
* `uninstall.php`, `.pot` file for translators and `.distignore`.
* New slug: meetup-artwork-generator.

= 1.2.0 =
* Portuguese, English and Spanish, with a language switcher on the page.
* Dark artwork.
* Optional venue on the artwork.
* WordPress logo box in the top left corner; calendar and clock icons on the date and time.
* Free-form meetup title, in a white box.
* Searchable city field and custom image watermark.
* More visible background dots.

= 1.1.0 =
* The generator moves out of the admin and becomes the site front page, independent of the theme.
* `[meetup_artwork_generator]` shortcode.
* Announcement texts for each social network, with a copy button.
* Venue and registration link fields.

= 1.0.0 =
* First version.
