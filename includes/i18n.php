<?php
/**
 * Language selection for the generator.
 *
 * Visitors pick the generator language on the page itself (?wpbr_lang=),
 * independently of the site language. The choice is kept in a cookie.
 * Translations live in languages/ as .l10n.php files (WordPress 6.5+).
 *
 * @package event-artwork-generator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'WPBR_ARTES_DOMAIN', 'event-artwork-generator' );
define( 'WPBR_ARTES_LANG_COOKIE', 'wpbr_artes_lang' );

/**
 * Languages offered in the selector, labelled in their own language.
 *
 * @return array Locale => native name.
 */
function wpbr_artes_languages() {
	return apply_filters(
		'wpbr_artes_languages',
		array(
			'pt_BR' => 'Português (Brasil)',
			'en_US' => 'English',
			'es_ES' => 'Español',
		)
	);
}

/**
 * Maps a WordPress locale to one of the generator languages.
 *
 * @param string $locale Locale such as pt_PT or es_MX.
 * @return string
 */
function wpbr_artes_match_language( $locale ) {
	$languages = wpbr_artes_languages();
	if ( isset( $languages[ $locale ] ) ) {
		return $locale;
	}
	foreach ( array_keys( $languages ) as $code ) {
		if ( strtok( $code, '_' ) === strtok( (string) $locale, '_' ) ) {
			return $code;
		}
	}
	return 'pt_BR';
}

/**
 * Reads and validates a language code from a request array (e.g. $_GET or $_COOKIE).
 *
 * @param array  $source Input array.
 * @param string $key    Array key.
 * @return string Valid language code, or empty string.
 */
function wpbr_artes_read_language( $source, $key ) {
	if ( ! isset( $source[ $key ] ) || ! is_string( $source[ $key ] ) ) {
		return '';
	}
	$value = preg_replace( '/[^A-Za-z_]/', '', wp_unslash( $source[ $key ] ) );
	return isset( wpbr_artes_languages()[ $value ] ) ? $value : '';
}

/**
 * The language requested in the URL, if valid.
 *
 * @return string Empty when none.
 */
function wpbr_artes_requested_language() {
	// Display preference only; nothing is saved besides a cookie.
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	return wpbr_artes_read_language( $_GET, 'wpbr_lang' );
}

/**
 * Best match for the browser languages (Accept-Language), if any.
 *
 * @return string Empty when none of the generator languages is accepted.
 */
function wpbr_artes_browser_language() {
	$header = isset( $_SERVER['HTTP_ACCEPT_LANGUAGE'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_ACCEPT_LANGUAGE'] ) ) : '';
	$ranked = array();
	foreach ( explode( ',', $header ) as $index => $part ) {
		$pieces = explode( ';', trim( $part ) );
		$tag    = str_replace( '-', '_', trim( $pieces[0] ) );
		$weight = 1.0;
		if ( isset( $pieces[1] ) && preg_match( '/q=([0-9.]+)/', $pieces[1], $match ) ) {
			$weight = (float) $match[1];
		}
		if ( $tag && $weight > 0 ) {
			// Keep the browser order for equal weights.
			$ranked[ $tag ] = $weight - $index / 1000;
		}
	}
	arsort( $ranked );

	$languages = wpbr_artes_languages();
	foreach ( array_keys( $ranked ) as $tag ) {
		foreach ( array_keys( $languages ) as $code ) {
			if ( strcasecmp( $code, $tag ) === 0 || strcasecmp( strtok( $code, '_' ), strtok( $tag, '_' ) ) === 0 ) {
				return $code;
			}
		}
	}
	return '';
}

/**
 * Generator language: URL, then cookie, then the browser languages, then
 * the site language, then English.
 *
 * @return string
 */
function wpbr_artes_current_language() {
	$requested = wpbr_artes_requested_language();
	if ( $requested ) {
		return $requested;
	}
	$cookie = wpbr_artes_read_language( $_COOKIE, WPBR_ARTES_LANG_COOKIE );
	if ( $cookie ) {
		return $cookie;
	}
	$browser = wpbr_artes_browser_language();
	if ( $browser ) {
		return $browser;
	}
	$site = determine_locale();
	if ( isset( wpbr_artes_languages()[ $site ] ) ) {
		return $site;
	}
	return apply_filters( 'wpbr_artes_default_language', 'en_US' );
}

/**
 * Messages of every translated generator language, read once per request.
 *
 * @return array[] Translations by English source text, one list per language.
 */
function wpbr_artes_all_messages() {
	static $messages = null;
	if ( null === $messages ) {
		$messages = array();
		foreach ( array_keys( wpbr_artes_languages() ) as $language ) {
			$file = WPBR_ARTES_PATH . 'languages/' . WPBR_ARTES_DOMAIN . '-' . $language . '.l10n.php';
			if ( is_readable( $file ) ) {
				$translation = include $file;
				$messages[]  = $translation['messages'];
			}
		}
	}
	return $messages;
}

/**
 * A text of the plugin in every generator language, English first. Tells an
 * untouched default from an edited one after a language switch, and finds
 * catalog names whatever the language of the site.
 *
 * @param string $text English source text, or one of its translations.
 * @return string[] Only the text itself when it has no translations.
 */
function wpbr_artes_in_every_language( $text ) {
	$messages = wpbr_artes_all_messages();
	$source   = $text;
	foreach ( $messages as $translations ) {
		if ( isset( $translations[ $text ] ) ) {
			$source = $text;
			break;
		}
		$found = array_search( $text, $translations, true );
		if ( false !== $found ) {
			$source = (string) $found;
		}
	}

	$versions = array( $source );
	foreach ( $messages as $translations ) {
		if ( isset( $translations[ $source ] ) ) {
			$versions[] = $translations[ $source ];
		}
	}
	return array_values( array_unique( $versions ) );
}

/**
 * Loads the plugin translations for a language. English is the source.
 *
 * @param string $language Generator language.
 */
function wpbr_artes_load_translations( $language ) {
	// Unloading also stops WordPress from loading the site language just in time.
	unload_textdomain( WPBR_ARTES_DOMAIN );
	if ( 'en_US' !== $language ) {
		load_textdomain( WPBR_ARTES_DOMAIN, WPBR_ARTES_PATH . 'languages/' . WPBR_ARTES_DOMAIN . '-' . $language . '.mo' );
	}
}

/**
 * Site language everywhere else (admin, plugin list).
 */
function wpbr_artes_init_translations() {
	wpbr_artes_load_translations( wpbr_artes_match_language( determine_locale() ) );
}
add_action( 'init', 'wpbr_artes_init_translations', 0 );

/**
 * On the generator, switches to the visitor's language and remembers it.
 */
function wpbr_artes_switch_language() {
	if ( ! wpbr_artes_is_generator_view() ) {
		return;
	}
	$requested = wpbr_artes_requested_language();
	if ( $requested && ! headers_sent() ) {
		setcookie(
			WPBR_ARTES_LANG_COOKIE,
			$requested,
			array(
				'expires'  => time() + YEAR_IN_SECONDS,
				'path'     => COOKIEPATH ? COOKIEPATH : '/',
				'domain'   => COOKIE_DOMAIN,
				'secure'   => is_ssl(),
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	}
	wpbr_artes_load_translations( wpbr_artes_current_language() );

	// The page changes with the visitor's language: keep caches from mixing them.
	if ( ! headers_sent() ) {
		header( 'Vary: Accept-Language, Cookie', false );
	}
}
add_action( 'template_redirect', 'wpbr_artes_switch_language' );

/**
 * Strings used by the scripts (interface and announcement texts).
 *
 * @return array
 */
function wpbr_artes_js_strings() {
	return array(
		// Interface.
		'none'               => __( 'None', 'event-artwork-generator' ),
		'customImage'        => __( 'My own image…', 'event-artwork-generator' ),
		'titlePlaceholder'   => __( 'Your meetup title', 'event-artwork-generator' ),
		/* translators: %s: community name, e.g. Brasil. */
		'onlineCommunity'    => __( 'WordPress %s (online)', 'event-artwork-generator' ),
		/* translators: %d: talk number. */
		'talkLabel'          => __( 'Talk %d', 'event-artwork-generator' ),
		/* translators: %d: supporter number. */
		'sponsorLabel'       => __( 'Supporter %d', 'event-artwork-generator' ),
		'imageError'         => __( 'This image could not be opened. Try a JPG or PNG file.', 'event-artwork-generator' ),
		'tooLong'            => __( 'The text is too long for this format; try shortening the title or the description.', 'event-artwork-generator' ),
		/* translators: %d: talk number. */
		'uploadPhoto'        => __( 'Upload photo for talk %d', 'event-artwork-generator' ),
		/* translators: %d: talk number. */
		'changePhoto'        => __( 'Change photo for talk %d', 'event-artwork-generator' ),
		/* translators: %d: supporter number. */
		'uploadLogo'         => __( 'Upload logo for supporter %d', 'event-artwork-generator' ),
		/* translators: %d: supporter number. */
		'changeLogo'         => __( 'Change logo for supporter %d', 'event-artwork-generator' ),
		'unsavedAll'         => __( 'This browser is not saving your draft (its storage is full or blocked). Everything you filled in will be lost when you leave or reload this page, so download the artwork first.', 'event-artwork-generator' ),
		/* translators: %s: list of images, e.g. "speaker photos and supporter logos". */
		'unsavedImages'      => __( 'This browser has no room to save the images. Your texts are saved, but the %s will be lost when you leave or reload this page, so download the artwork first.', 'event-artwork-generator' ),
		'lostPhotos'         => __( 'speaker photos', 'event-artwork-generator' ),
		'lostLogos'          => __( 'supporter logos', 'event-artwork-generator' ),
		'lostWatermark'      => __( 'background image', 'event-artwork-generator' ),
		'draftRecovered'     => __( 'Part of your saved draft could not be read and was reset. Check the form before downloading.', 'event-artwork-generator' ),
		'copiedMissing'      => __( 'Parts [in brackets] still need to be filled in.', 'event-artwork-generator' ),
		'pastDate'           => __( 'This date has already passed.', 'event-artwork-generator' ),
		/* translators: %d: talk number. */
		'talkRemoved'        => __( 'Talk %d removed.', 'event-artwork-generator' ),
		/* translators: %d: supporter number. */
		'sponsorRemoved'     => __( 'Supporter %d removed.', 'event-artwork-generator' ),
		'undo'               => __( 'Undo', 'event-artwork-generator' ),
		'downloadAnyway'     => __( 'Download anyway', 'event-artwork-generator' ),
		'shareAnyway'        => __( 'Share anyway', 'event-artwork-generator' ),
		'downloaded'         => __( 'Artwork downloaded.', 'event-artwork-generator' ),
		'shared'             => __( 'Artwork shared.', 'event-artwork-generator' ),
		/* translators: %d: number of artworks. */
		'downloadingAll'     => __( 'Downloading %d artworks…', 'event-artwork-generator' ),
		/* translators: %d: number of artworks. */
		'downloadedAll'      => __( '%d artworks downloaded.', 'event-artwork-generator' ),
		'downloadFailed'     => __( 'The image could not be created. Try again.', 'event-artwork-generator' ),
		'copyTextFor'        => __( 'Copy the text for:', 'event-artwork-generator' ),
		'seeTexts'           => __( 'See the announcement texts', 'event-artwork-generator' ),
		'nextConfirm'        => __( 'Start a new event? The city, venue, supporters and colors stay. The title, date, time, description, talks and link are erased.', 'event-artwork-generator' ),
		'resetConfirm'       => __( 'Erase everything you filled in and start a new artwork?', 'event-artwork-generator' ),
		'importConfirm'      => __( 'This link opens a new event. Replace the draft saved in this browser, including its images?', 'event-artwork-generator' ),
		'copied'             => __( 'Text copied!', 'event-artwork-generator' ),
		'copyFailed'         => __( 'Could not copy automatically. The text is selected: press Ctrl+C (or Cmd+C).', 'event-artwork-generator' ),
		/* translators: %s: social network name. */
		'textFor'            => __( 'Text for %s', 'event-artwork-generator' ),
		/* translators: 1: number of characters, 2: character limit. */
		'charsOf'            => __( '%1$s of %2$s characters', 'event-artwork-generator' ),
		/* translators: %s: number of characters. */
		'chars'              => __( '%s characters', 'event-artwork-generator' ),
		'modeInPerson'       => __( 'In person', 'event-artwork-generator' ),
		'modeOnline'         => __( 'Online', 'event-artwork-generator' ),
		/* translators: %s: city name. */
		'communityOf'        => __( '%s WordPress Community', 'event-artwork-generator' ),
		'community'          => __( 'WordPress Community', 'event-artwork-generator' ),
		'defaultTalk'        => __( 'Getting started with the block editor', 'event-artwork-generator' ),
		'defaultSpeaker'     => __( 'Speaker name', 'event-artwork-generator' ),
		'defaultHighlight'   => __( 'Free event', 'event-artwork-generator' ),

		// Announcement texts: placeholders for missing information.
		'missingDate'        => __( '[date]', 'event-artwork-generator' ),
		'missingTime'        => __( '[time]', 'event-artwork-generator' ),
		'missingVenue'       => __( '[venue and address]', 'event-artwork-generator' ),
		'missingLink'        => __( '[registration link]', 'event-artwork-generator' ),
		'missingCity'        => __( '[city]', 'event-artwork-generator' ),
		'missingTalk'        => __( '[talk title]', 'event-artwork-generator' ),
		'missingSpeaker'     => __( '[speaker name]', 'event-artwork-generator' ),

		// Announcement texts: shared pieces.
		/* translators: %s: community name. */
		'hook'               => __( 'A new %s meetup is coming up!', 'event-artwork-generator' ),
		/* translators: %s: community name. */
		'hookOnline'         => __( 'A new online %s meetup is coming up!', 'event-artwork-generator' ),
		'aboutOnline'        => __( 'An open gathering to learn, share experiences and meet people who use WordPress all over Brazil.', 'event-artwork-generator' ),
		/* translators: %s: city name. */
		'aboutCity'          => __( 'An open gathering to learn, share experiences and meet other people who use WordPress in %s.', 'event-artwork-generator' ),
		'onSunday'           => _x( 'On', 'before Sunday', 'event-artwork-generator' ),
		'onMonday'           => _x( 'On', 'before Monday', 'event-artwork-generator' ),
		'onTuesday'          => _x( 'On', 'before Tuesday', 'event-artwork-generator' ),
		'onWednesday'        => _x( 'On', 'before Wednesday', 'event-artwork-generator' ),
		'onThursday'         => _x( 'On', 'before Thursday', 'event-artwork-generator' ),
		'onFriday'           => _x( 'On', 'before Friday', 'event-artwork-generator' ),
		'onSaturday'         => _x( 'On', 'before Saturday', 'event-artwork-generator' ),
		'onUnknown'          => _x( 'On', 'before a missing date', 'event-artwork-generator' ),
		/* translators: %s: time, e.g. 7 PM. */
		'atTime'             => __( 'at %s', 'event-artwork-generator' ),
		/* translators: %s: city name. */
		'weMeetIn'           => __( 'we meet in %s.', 'event-artwork-generator' ),
		'weMeetOnline'       => __( 'we meet online.', 'event-artwork-generator' ),
		'tzBRT'              => __( 'Brasília time', 'event-artwork-generator' ),
		'tzACT'              => __( 'Acre time', 'event-artwork-generator' ),
		'tzAMT'              => __( 'Manaus time', 'event-artwork-generator' ),
		'online'             => __( 'Online', 'event-artwork-generator' ),
		'when'               => __( 'When:', 'event-artwork-generator' ),
		'where'              => __( 'Where:', 'event-artwork-generator' ),
		/* translators: 1: talk title, 2: speaker name. */
		'talkWith'           => __( '%1$s — with %2$s', 'event-artwork-generator' ),
		'tagCommunity'       => _x( 'WordPressCommunity', 'hashtag, no spaces', 'event-artwork-generator' ),

		// Meetup.com.
		'meetupOnlineWhere'  => __( 'Online. The streaming link is available here on Meetup for everyone who RSVPs.', 'event-artwork-generator' ),
		'schedule'           => __( 'SCHEDULE', 'event-artwork-generator' ),
		'audienceTitle'      => __( 'WHO IS IT FOR', 'event-artwork-generator' ),
		'audience'           => __( 'For people who use WordPress, build sites, develop or are just getting started. No experience needed: the community is open and welcoming.', 'event-artwork-generator' ),
		'supportTitle'       => __( 'SUPPORT', 'event-artwork-generator' ),
		/* translators: %s: list of supporters. */
		'thanks'             => __( 'Special thanks for the support: %s.', 'event-artwork-generator' ),
		'rsvp'               => __( 'RSVP here on Meetup to get the event reminders. If you can no longer make it, update your RSVP to free up the spot for someone else.', 'event-artwork-generator' ),
		'conduct'            => __( 'WordPress community events follow the community code of conduct: respect and a welcoming space come first.', 'event-artwork-generator' ),

		// Facebook.
		'onSchedule'         => __( 'On the schedule:', 'event-artwork-generator' ),
		/* translators: %s: registration link. */
		'saveSpot'           => __( 'Save your spot: %s', 'event-artwork-generator' ),
		/* translators: %s: list of supporters. */
		'thanksCasual'       => __( 'Thanks for the support, %s!', 'event-artwork-generator' ),
		'shareFacebook'      => __( 'Know someone who would enjoy this? Tag them in the comments or share!', 'event-artwork-generator' ),

		// Instagram.
		'speakers'           => __( 'Speakers:', 'event-artwork-generator' ),
		'linkInBio'          => __( 'Registration via the link in bio.', 'event-artwork-generator' ),
		'tagFriend'          => __( 'Tag who is coming with you!', 'event-artwork-generator' ),

		// LinkedIn.
		/* translators: %s: venue. */
		'venue'              => __( 'Venue: %s', 'event-artwork-generator' ),
		/* translators: %s: registration link. */
		'registration'       => __( 'Registration: %s', 'event-artwork-generator' ),
		'shareLinkedin'      => __( 'Know someone who would enjoy this? Share it or tag them in the comments.', 'event-artwork-generator' ),

		// X.
		/* translators: %s: city name. */
		'xHookCity'          => __( 'WordPress meetup in %s', 'event-artwork-generator' ),
		'xHookOnline'        => __( 'Online WordPress meetup', 'event-artwork-generator' ),
		/* translators: %d: number of talks. */
		'xTalks'             => __( '%d talks on the schedule', 'event-artwork-generator' ),
		/* translators: %s: city name. */
		'xIn'                => __( 'in %s', 'event-artwork-generator' ),
		'xOnline'            => __( 'online', 'event-artwork-generator' ),

		// WhatsApp.
		'scheduleShort'      => __( 'Schedule:', 'event-artwork-generator' ),
		'register'           => __( 'Register:', 'event-artwork-generator' ),
		'forward'            => __( 'Forward this to anyone who would enjoy it!', 'event-artwork-generator' ),

		// Networks.
		'meetupHint'         => __( 'Event description', 'event-artwork-generator' ),
		'meetupTip'          => __( 'Paste it in the event description. Use the artwork title as the event name and upload the "Meetup.com" artwork as the cover image.', 'event-artwork-generator' ),
		'facebookHint'       => __( 'Post or event', 'event-artwork-generator' ),
		'facebookTip'        => __( 'Post it with the "Facebook" or "Square" artwork. If you create a Facebook event, use this text as its description.', 'event-artwork-generator' ),
		'instagramHint'      => __( 'Post caption', 'event-artwork-generator' ),
		'instagramTip'       => __( 'Links in captions are not clickable on Instagram: put the registration link in your bio or use the link sticker in Stories. Tag the speakers and supporters on the image.', 'event-artwork-generator' ),
		'linkedinHint'       => __( 'Post', 'event-artwork-generator' ),
		'linkedinTip'        => __( 'After pasting, tag the speakers and supporting companies by typing @ before their names. This increases the reach of the post.', 'event-artwork-generator' ),
		'xHint'              => __( 'Up to 280 characters', 'event-artwork-generator' ),
		'xTip'               => __( 'The text is adjusted to fit 280 characters (each link counts as 23). To detail the schedule, reply to your own post.', 'event-artwork-generator' ),
		'whatsappHint'       => __( 'Groups and lists', 'event-artwork-generator' ),
		'whatsappTip'        => __( 'Asterisks make text bold on WhatsApp. Send it with the "Square" artwork (chats) or the "Status / Stories" one (status).', 'event-artwork-generator' ),
	);
}
