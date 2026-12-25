<?php
/**
 * Generator markup, shared by the full-page template and the shortcode.
 * Behaviour lives in assets/js/app.js.
 *
 * @package event-artwork-generator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Prints the shared header controls for repeatable talk and sponsor items.
 */
function wpbr_artes_render_item_head() {
	?>
	<div class="wpbr-item__head">
		<strong class="wpbr-item__label"></strong>
		<span class="wpbr-item__tools">
			<button type="button" class="wpbr-link" data-action="up" aria-label="<?php esc_attr_e( 'Move up', 'event-artwork-generator' ); ?>"><span class="wpbr-icon wpbr-icon--arrow-up-alt2" aria-hidden="true"></span></button>
			<button type="button" class="wpbr-link" data-action="down" aria-label="<?php esc_attr_e( 'Move down', 'event-artwork-generator' ); ?>"><span class="wpbr-icon wpbr-icon--arrow-down-alt2" aria-hidden="true"></span></button>
			<button type="button" class="wpbr-link wpbr-link--danger" data-action="remove"><?php esc_html_e( 'Remove', 'event-artwork-generator' ); ?></button>
		</span>
	</div>
	<?php
}

/**
 * Prints the generator.
 *
 * @param string $intro Optional text shown above the first field.
 */
function wpbr_artes_render_generator( $intro = '' ) {
	?>
	<div class="wpbr-artes">
		<noscript>
			<p class="wpbr-notice"><?php esc_html_e( 'The generator needs JavaScript enabled in your browser.', 'event-artwork-generator' ); ?></p>
		</noscript>

		<div class="wpbr-notice wpbr-artes__notice" id="wpbr-notice" role="status" aria-live="polite" hidden></div>

		<div class="wpbr-artes__layout">
			<form class="wpbr-artes__form" id="wpbr-artes-form" autocomplete="off" onsubmit="return false;">
				<?php if ( $intro ) : ?>
					<p class="wpbr-artes__intro"><?php echo esc_html( $intro ); ?></p>
				<?php endif; ?>
				<p class="wpbr-help wpbr-artes__tip"><?php esc_html_e( 'Click or tap a part of the artwork to go straight to its field.', 'event-artwork-generator' ); ?></p>

				<section class="wpbr-step">
					<h2 class="wpbr-step__title"><?php esc_html_e( 'Your community', 'event-artwork-generator' ); ?></h2>

					<div class="wpbr-field">
						<label for="wpbr-city"><?php esc_html_e( 'City', 'event-artwork-generator' ); ?></label>
						<div class="wpbr-search">
							<span class="wpbr-icon wpbr-icon--search" aria-hidden="true"></span>
							<input type="text" id="wpbr-city" list="wpbr-city-list" data-field="cityQuery" aria-describedby="wpbr-city-help" placeholder="<?php esc_attr_e( 'Type to search, e.g.: Curitiba', 'event-artwork-generator' ); ?>">
						</div>
						<datalist id="wpbr-city-list"></datalist>
						<p class="wpbr-help" id="wpbr-city-help"><?php esc_html_e( 'Pick a community from the list or type any city.', 'event-artwork-generator' ); ?></p>
					</div>

					<div class="wpbr-field">
						<label for="wpbr-landmark"><?php esc_html_e( 'Landmark in the background', 'event-artwork-generator' ); ?></label>
						<select id="wpbr-landmark" data-field="landmark" aria-describedby="wpbr-landmark-help"></select>
						<p class="wpbr-help" id="wpbr-landmark-help"><?php esc_html_e( 'Shows up as a shadow in the bottom right corner of the artwork.', 'event-artwork-generator' ); ?></p>
					</div>

					<div class="wpbr-field" data-show-when="landmark=custom">
						<span class="wpbr-field__label" id="wpbr-watermark-label"><?php esc_html_e( 'Your image', 'event-artwork-generator' ); ?></span>
						<div class="wpbr-watermark">
							<button type="button" class="wpbr-photo__button wpbr-watermark__button" id="wpbr-watermark" aria-labelledby="wpbr-watermark-label wpbr-watermark-text">
								<img alt="" hidden>
								<span class="wpbr-photo__placeholder"><span class="wpbr-icon wpbr-icon--format-image" aria-hidden="true"></span><span id="wpbr-watermark-text"><?php esc_html_e( 'Upload image', 'event-artwork-generator' ); ?></span></span>
							</button>
							<p class="wpbr-help"><?php esc_html_e( 'A photo or drawing of a local landmark. It becomes a blue watermark: dark areas show up, light areas disappear. Images with a transparent background work best.', 'event-artwork-generator' ); ?></p>
						</div>
						<input type="file" accept="image/*" id="wpbr-watermark-file" hidden>
					</div>
				</section>

				<section class="wpbr-step">
					<h2 class="wpbr-step__title"><?php esc_html_e( 'About the event', 'event-artwork-generator' ); ?></h2>

					<fieldset class="wpbr-field">
						<legend><?php esc_html_e( 'Event type', 'event-artwork-generator' ); ?></legend>
						<div class="wpbr-segmented">
							<label><input type="radio" name="wpbr-mode" value="presencial" data-field="mode"><span><?php esc_html_e( 'In person', 'event-artwork-generator' ); ?></span></label>
							<label><input type="radio" name="wpbr-mode" value="online" data-field="mode"><span><?php esc_html_e( 'Online', 'event-artwork-generator' ); ?></span></label>
						</div>
					</fieldset>

					<div class="wpbr-field">
						<label for="wpbr-title"><?php esc_html_e( 'Meetup title (theme)', 'event-artwork-generator' ); ?></label>
						<textarea id="wpbr-title" data-field="title" rows="2" maxlength="90" aria-describedby="wpbr-title-help" placeholder="<?php esc_attr_e( 'E.g.: Behind the scenes of WordPress projects', 'event-artwork-generator' ); ?>"></textarea>
						<p class="wpbr-help" id="wpbr-title-help"><?php esc_html_e( 'Goes inside the blue box.', 'event-artwork-generator' ); ?></p>
					</div>

					<div class="wpbr-field-row">
						<div class="wpbr-field">
							<label for="wpbr-date"><?php esc_html_e( 'Date', 'event-artwork-generator' ); ?></label>
							<input type="date" id="wpbr-date" data-field="date" aria-describedby="wpbr-date-warning">
						</div>
						<div class="wpbr-field">
							<label for="wpbr-time"><?php esc_html_e( 'Time', 'event-artwork-generator' ); ?></label>
							<input type="time" id="wpbr-time" data-field="time">
						</div>
						<div class="wpbr-field">
							<label for="wpbr-tz"><abbr title="<?php esc_attr_e( 'Time zone', 'event-artwork-generator' ); ?>"><?php echo esc_html_x( 'TZ', 'time zone abbreviation', 'event-artwork-generator' ); ?></abbr></label>
							<input type="text" id="wpbr-tz" data-field="tz" maxlength="6" placeholder="BRT" autocapitalize="characters" spellcheck="false">
						</div>
					</div>

					<p class="wpbr-warning" id="wpbr-date-warning" role="status"></p>
					<p class="wpbr-help wpbr-field-hint"><?php esc_html_e( 'Without date and time, the artwork shows the block editor toolbar.', 'event-artwork-generator' ); ?></p>

					<div class="wpbr-field" data-show-when="mode=presencial">
						<label for="wpbr-venue"><?php esc_html_e( 'Venue and address', 'event-artwork-generator' ); ?></label>
						<input type="text" id="wpbr-venue" data-field="venue" maxlength="140" placeholder="<?php esc_attr_e( 'E.g.: University auditorium · 123 Example St – Downtown', 'event-artwork-generator' ); ?>">
						<label class="wpbr-check">
							<input type="checkbox" data-field="showVenue" aria-describedby="wpbr-venue-help">
							<span><?php esc_html_e( 'Show the venue on the artwork', 'event-artwork-generator' ); ?></span>
						</label>
						<p class="wpbr-help wpbr-check-help" id="wpbr-venue-help"><?php esc_html_e( 'If this is off, the venue only goes into the announcement texts.', 'event-artwork-generator' ); ?></p>
					</div>

					<div class="wpbr-field">
						<label for="wpbr-link"><?php esc_html_e( 'Registration link', 'event-artwork-generator' ); ?></label>
						<input type="url" id="wpbr-link" data-field="link" inputmode="url" aria-describedby="wpbr-link-help" placeholder="<?php esc_attr_e( 'E.g.: https://www.meetup.com/your-group/events/…', 'event-artwork-generator' ); ?>">
						<p class="wpbr-help" id="wpbr-link-help"><?php esc_html_e( 'The event page on Meetup.com or wherever people RSVP. Used in the announcement texts.', 'event-artwork-generator' ); ?></p>
					</div>

					<details class="wpbr-group wpbr-group--sub" id="wpbr-optional">
						<summary>
							<span class="wpbr-group__name"><?php esc_html_e( 'optional', 'event-artwork-generator' ); ?></span>
							<span class="wpbr-group__contents"><?php esc_html_e( 'Description, footer highlight, title style, edition, lines next to the logo and second time.', 'event-artwork-generator' ); ?></span>
						</summary>
						<div class="wpbr-group__body">
							<div class="wpbr-field">
								<label for="wpbr-description"><?php esc_html_e( 'Description', 'event-artwork-generator' ); ?></label>
								<textarea id="wpbr-description" data-field="description" rows="3" maxlength="200" placeholder="<?php esc_attr_e( 'E.g.: Learn about the challenges and solutions behind real projects built with WordPress.', 'event-artwork-generator' ); ?>"></textarea>
							</div>
							<div class="wpbr-field">
								<label for="wpbr-highlight"><?php esc_html_e( 'Footer highlight', 'event-artwork-generator' ); ?></label>
								<input type="text" id="wpbr-highlight" data-field="highlight" maxlength="60" placeholder="<?php esc_attr_e( 'E.g.: Free event', 'event-artwork-generator' ); ?>">
							</div>
							<fieldset class="wpbr-field">
								<legend><?php esc_html_e( 'Title style', 'event-artwork-generator' ); ?></legend>
								<div class="wpbr-segmented">
									<label><input type="radio" name="wpbr-title-weight" value="400" data-field="titleWeight"><span><?php esc_html_e( 'Regular', 'event-artwork-generator' ); ?></span></label>
									<label><input type="radio" name="wpbr-title-weight" value="700" data-field="titleWeight"><span class="is-bold"><?php esc_html_e( 'Bold', 'event-artwork-generator' ); ?></span></label>
								</div>
							</fieldset>
							<div class="wpbr-field">
								<label for="wpbr-edition"><?php esc_html_e( 'Edition number', 'event-artwork-generator' ); ?></label>
								<input type="text" id="wpbr-edition" data-field="edition" inputmode="numeric" maxlength="6" placeholder="<?php esc_attr_e( 'E.g.: 18', 'event-artwork-generator' ); ?>">
							</div>
							<div class="wpbr-field">
								<label for="wpbr-header"><?php esc_html_e( 'Next to the logo, first line', 'event-artwork-generator' ); ?></label>
								<input type="text" id="wpbr-header" data-field="header" maxlength="50" aria-describedby="wpbr-header-help" placeholder="<?php esc_attr_e( 'E.g.: Joinville WordPress Community', 'event-artwork-generator' ); ?>">
							</div>
							<div class="wpbr-field">
								<label for="wpbr-subheader"><?php esc_html_e( 'Next to the logo, second line', 'event-artwork-generator' ); ?></label>
								<input type="text" id="wpbr-subheader" data-field="subheader" maxlength="40" aria-describedby="wpbr-header-help" placeholder="<?php esc_attr_e( 'E.g.: #18 In person', 'event-artwork-generator' ); ?>">
								<p class="wpbr-help" id="wpbr-header-help"><?php esc_html_e( 'Filled in from the city, edition and event type. Edit them if you want.', 'event-artwork-generator' ); ?></p>
							</div>
							<div class="wpbr-field-row wpbr-field-row--secondary">
								<div class="wpbr-field">
									<label for="wpbr-time2"><?php esc_html_e( 'Second time', 'event-artwork-generator' ); ?></label>
									<input type="time" id="wpbr-time2" data-field="time2">
								</div>
								<div class="wpbr-field">
									<label for="wpbr-tz2"><abbr title="<?php esc_attr_e( 'Time zone', 'event-artwork-generator' ); ?>"><?php echo esc_html_x( 'TZ', 'time zone abbreviation', 'event-artwork-generator' ); ?></abbr></label>
									<input type="text" id="wpbr-tz2" data-field="tz2" maxlength="6" placeholder="UTC" autocapitalize="characters" spellcheck="false">
								</div>
							</div>
							<p class="wpbr-help wpbr-field-hint"><?php esc_html_e( 'The second time shows up below the first one, e.g. the same time in another time zone.', 'event-artwork-generator' ); ?></p>
						</div>
					</details>
				</section>

				<details class="wpbr-step wpbr-group" id="wpbr-group-talks" open>
					<summary><h2 class="wpbr-step__title"><?php esc_html_e( 'Talks and speakers', 'event-artwork-generator' ); ?></h2></summary>
					<div class="wpbr-group__body">
						<div class="wpbr-list" id="wpbr-talks"></div>
						<div class="wpbr-undo" id="wpbr-undo-talks" hidden></div>
						<button type="button" class="wpbr-btn" id="wpbr-add-talk">
							<span class="wpbr-icon wpbr-icon--plus-alt2" aria-hidden="true"></span><?php esc_html_e( 'Add talk', 'event-artwork-generator' ); ?>
						</button>
					</div>
				</details>

				<details class="wpbr-step wpbr-group" id="wpbr-group-sponsors">
					<summary><h2 class="wpbr-step__title"><?php esc_html_e( 'Supporters and sponsors', 'event-artwork-generator' ); ?></h2></summary>
					<div class="wpbr-group__body">
						<p class="wpbr-help wpbr-step__intro"><?php esc_html_e( 'Logos of whoever supports or hosts the event. PNG with a transparent background works best.', 'event-artwork-generator' ); ?></p>
						<div class="wpbr-list" id="wpbr-sponsors"></div>
						<div class="wpbr-undo" id="wpbr-undo-sponsors" hidden></div>
						<button type="button" class="wpbr-btn" id="wpbr-add-sponsor">
							<span class="wpbr-icon wpbr-icon--plus-alt2" aria-hidden="true"></span><?php esc_html_e( 'Add logo', 'event-artwork-generator' ); ?>
						</button>
					</div>
				</details>

				<p class="wpbr-artes__reset">
					<button type="button" class="wpbr-link" id="wpbr-next-event"><?php esc_html_e( 'New event for the same community', 'event-artwork-generator' ); ?></button>
					<button type="button" class="wpbr-link wpbr-link--danger" id="wpbr-reset"><?php esc_html_e( 'Start over', 'event-artwork-generator' ); ?></button>
				</p>

				<?php // Stays at the bottom of the screen while the form scrolls. Stacked layout only. ?>
				<div class="wpbr-bar" id="wpbr-bar">
					<div class="wpbr-done" id="wpbr-bar-done"></div>
					<div class="wpbr-bar__actions">
						<button type="button" class="wpbr-btn wpbr-btn--primary wpbr-btn--large" id="wpbr-bar-download">
							<span class="wpbr-icon wpbr-icon--download" aria-hidden="true"></span>
							<span class="wpbr-bar__label"><?php esc_html_e( 'Download this artwork', 'event-artwork-generator' ); ?> <small id="wpbr-bar-format"></small></span>
						</button>
						<button type="button" class="wpbr-btn wpbr-btn--large" data-share hidden>
							<span class="wpbr-icon wpbr-icon--share" aria-hidden="true"></span>
							<span class="wpbr-bar__share"><?php esc_html_e( 'Share', 'event-artwork-generator' ); ?></span>
						</button>
					</div>
				</div>
			</form>

			<div class="wpbr-artes__preview">
				<section class="wpbr-stage" aria-labelledby="wpbr-stage-title">
					<div class="wpbr-stage__head">
						<h2 class="wpbr-step__title" id="wpbr-stage-title"><?php esc_html_e( 'Choose the format and download', 'event-artwork-generator' ); ?></h2>
						<fieldset class="wpbr-field wpbr-theme-field">
							<legend><?php esc_html_e( 'Artwork colors', 'event-artwork-generator' ); ?></legend>
							<div class="wpbr-segmented">
								<label><input type="radio" name="wpbr-theme" value="light" data-field="theme"><span><?php esc_html_e( 'Light', 'event-artwork-generator' ); ?></span></label>
								<label><input type="radio" name="wpbr-theme" value="dark" data-field="theme"><span><?php esc_html_e( 'Dark', 'event-artwork-generator' ); ?></span></label>
							</div>
						</fieldset>
					</div>
					<div class="wpbr-canvas-wrap">
						<?php // The size of the first format reserves the space before the first render. ?>
						<canvas id="wpbr-canvas" width="1920" height="1080" role="img" aria-label="<?php esc_attr_e( 'Artwork preview', 'event-artwork-generator' ); ?>"></canvas>
					</div>
					<div class="wpbr-stage__controls">
						<div class="wpbr-formats" id="wpbr-formats" role="radiogroup" aria-label="<?php esc_attr_e( 'Artwork format', 'event-artwork-generator' ); ?>"></div>
						<p class="wpbr-size" id="wpbr-size" aria-live="polite"></p>
						<div class="wpbr-actions">
							<button type="button" class="wpbr-btn wpbr-btn--primary wpbr-btn--large" id="wpbr-download">
								<span class="wpbr-icon wpbr-icon--download" aria-hidden="true"></span><?php esc_html_e( 'Download this artwork', 'event-artwork-generator' ); ?>
							</button>
							<button type="button" class="wpbr-btn wpbr-btn--large" id="wpbr-download-all"><?php esc_html_e( 'Download all formats', 'event-artwork-generator' ); ?></button>
							<button type="button" class="wpbr-btn wpbr-btn--large" data-share hidden>
								<span class="wpbr-icon wpbr-icon--share" aria-hidden="true"></span><?php esc_html_e( 'Share', 'event-artwork-generator' ); ?>
							</button>
							<div class="wpbr-done" id="wpbr-done"></div>
						</div>
					</div>
				</section>
			</div>
		</div>

		<section class="wpbr-step wpbr-copy" id="wpbr-copy">
			<h2 class="wpbr-step__title">
				<?php esc_html_e( 'Announcement texts', 'event-artwork-generator' ); ?>
				<span class="wpbr-step__optional"><?php esc_html_e( 'optional', 'event-artwork-generator' ); ?></span>
			</h2>
			<p class="wpbr-help wpbr-step__intro">
				<?php esc_html_e( 'Ready-made texts with the event details, written the way each network works. Open a network, review and copy. Anything [in brackets] still needs to be filled in the form.', 'event-artwork-generator' ); ?>
			</p>
			<div class="wpbr-pending" id="wpbr-pending" hidden>
				<h3 class="wpbr-pending__title" id="wpbr-pending-title"><?php esc_html_e( 'Missing info', 'event-artwork-generator' ); ?></h3>
				<ul class="wpbr-pending__list" aria-labelledby="wpbr-pending-title"></ul>
			</div>
			<div class="wpbr-copy__list" id="wpbr-copy-list"></div>
		</section>

		<dialog class="wpbr-check-dialog" id="wpbr-check" aria-labelledby="wpbr-check-title" aria-describedby="wpbr-check-text">
			<h2 class="wpbr-step__title" id="wpbr-check-title"><?php esc_html_e( 'Missing info', 'event-artwork-generator' ); ?></h2>
			<p id="wpbr-check-text"><?php esc_html_e( 'These parts of the artwork are empty or still show sample text. Choose one to fill it in.', 'event-artwork-generator' ); ?></p>
			<ul class="wpbr-pending__list"></ul>
			<div class="wpbr-check-dialog__actions">
				<button type="button" class="wpbr-btn wpbr-btn--primary" data-close><?php esc_html_e( 'Back to the form', 'event-artwork-generator' ); ?></button>
				<button type="button" class="wpbr-btn" data-anyway></button>
			</div>
		</dialog>

		<template id="wpbr-talk-template">
			<div class="wpbr-item">
				<?php wpbr_artes_render_item_head(); ?>
				<div class="wpbr-item__body">
					<div class="wpbr-photo">
						<button type="button" class="wpbr-photo__button" data-action="photo">
							<img alt="" hidden>
							<span class="wpbr-photo__placeholder"><span class="wpbr-icon wpbr-icon--camera" aria-hidden="true"></span><?php esc_html_e( 'Photo', 'event-artwork-generator' ); ?></span>
						</button>
						<button type="button" class="wpbr-link wpbr-photo__remove" data-action="clear-photo" hidden><?php esc_html_e( 'Remove photo', 'event-artwork-generator' ); ?></button>
						<input type="file" accept="image/*" hidden>
					</div>
					<div class="wpbr-item__fields">
						<label><?php esc_html_e( 'Talk title', 'event-artwork-generator' ); ?><input type="text" data-key="title" maxlength="80" placeholder="<?php esc_attr_e( 'E.g.: Getting started with the block editor', 'event-artwork-generator' ); ?>"></label>
						<label><?php esc_html_e( 'Speaker name', 'event-artwork-generator' ); ?><input type="text" data-key="speaker" maxlength="60" placeholder="<?php esc_attr_e( 'E.g.: Ana Souza', 'event-artwork-generator' ); ?>"></label>
					</div>
				</div>
			</div>
		</template>

		<template id="wpbr-sponsor-template">
			<div class="wpbr-item">
				<?php wpbr_artes_render_item_head(); ?>
				<div class="wpbr-item__body">
					<div class="wpbr-photo wpbr-photo--logo">
						<button type="button" class="wpbr-photo__button" data-action="photo">
							<img alt="" hidden>
							<span class="wpbr-photo__placeholder"><span class="wpbr-icon wpbr-icon--upload" aria-hidden="true"></span><?php esc_html_e( 'Upload logo', 'event-artwork-generator' ); ?></span>
						</button>
						<button type="button" class="wpbr-link wpbr-photo__remove" data-action="clear-photo" hidden><?php esc_html_e( 'Remove logo', 'event-artwork-generator' ); ?></button>
						<input type="file" accept="image/*" hidden>
					</div>
					<div class="wpbr-item__fields">
						<label><?php esc_html_e( 'Name (shown in the texts, and on the artwork if there is no logo)', 'event-artwork-generator' ); ?><input type="text" data-key="name" maxlength="40" placeholder="<?php esc_attr_e( 'E.g.: Example Agency', 'event-artwork-generator' ); ?>"></label>
					</div>
				</div>
			</div>
		</template>

		<template id="wpbr-copy-template">
			<details class="wpbr-copy__item">
				<summary>
					<span class="wpbr-copy__icon wpbr-icon" aria-hidden="true"></span>
					<span class="wpbr-copy__name"></span>
					<span class="wpbr-copy__hint"></span>
					<span class="wpbr-copy__badge" hidden><?php esc_html_e( 'Missing info', 'event-artwork-generator' ); ?></span>
				</summary>
				<div class="wpbr-copy__body">
					<p class="wpbr-copy__tip"></p>
					<textarea class="wpbr-copy__text" readonly rows="12"></textarea>
					<div class="wpbr-copy__bar">
						<span class="wpbr-copy__count"></span>
						<span class="wpbr-copy__status" role="status" aria-live="polite"></span>
						<button type="button" class="wpbr-btn wpbr-btn--primary" data-action="copy">
							<span class="wpbr-icon wpbr-icon--clipboard" aria-hidden="true"></span><?php esc_html_e( 'Copy text', 'event-artwork-generator' ); ?>
						</button>
					</div>
				</div>
			</details>
		</template>
	</div>
	<?php
}
