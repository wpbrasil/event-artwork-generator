<?php
/**
 * Abilities API registrations (WordPress 6.9+).
 *
 * The hooks below never fire on older versions, so the plugin keeps working
 * there without abilities. MCP clients reach them through the MCP Adapter.
 *
 * Descriptions and error messages are read by agents and stay in English,
 * like the WebMCP tools in assets/js/webmcp.js.
 *
 * @package event-artwork-generator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers the ability category.
 */
function wpbr_artes_register_ability_category() {
	wp_register_ability_category(
		'event-artwork-generator',
		array(
			'label'       => __( 'Event Artwork Generator', 'event-artwork-generator' ),
			'description' => 'Prepares artwork and announcement texts for WordPress community meetups.',
		)
	);
}
add_action( 'wp_abilities_api_categories_init', 'wpbr_artes_register_ability_category' );

/**
 * Registers the abilities.
 */
function wpbr_artes_register_abilities() {
	$text = function ( $description, $max_length ) {
		return array(
			'type'        => 'string',
			'description' => $description,
			'maxLength'   => $max_length,
		);
	};
	$meta = function ( $readonly ) {
		return array(
			'show_in_rest' => true,
			'mcp'          => array( 'public' => true ),
			'annotations'  => array(
				'readonly'    => $readonly,
				'destructive' => false,
				'idempotent'  => true,
			),
		);
	};

	$search_schema = function ( $by ) use ( $text ) {
		return array(
			'type'                 => 'object',
			'default'              => (object) array(),
			'properties'           => array(
				'search' => $text( "Optional filter by $by; case, accents and punctuation are ignored.", 100 ),
			),
			'additionalProperties' => false,
		);
	};

	wp_register_ability(
		'event-artwork-generator/list-cities',
		array(
			'label'               => __( 'List community cities', 'event-artwork-generator' ),
			'description'         => 'Lists the WordPress communities the generator knows, with their default landmark and time zone. Use it to resolve a city before create-event.',
			'category'            => 'event-artwork-generator',
			'input_schema'        => $search_schema( 'city name, in any generator language, or state code, e.g. SP' ),
			'output_schema'       => array(
				'type'  => 'array',
				'items' => array(
					'type'       => 'object',
					'properties' => array(
						'id'       => array( 'type' => 'string' ),
						'name'     => array( 'type' => 'string' ),
						'state'    => array( 'type' => 'string' ),
						'group'    => array( 'type' => 'string' ),
						'landmark' => array( 'type' => 'string' ),
						'tz'       => array( 'type' => 'string' ),
						'online'   => array( 'type' => 'boolean' ),
					),
				),
			),
			'execute_callback'    => 'wpbr_artes_ability_list_cities',
			'permission_callback' => 'wpbr_artes_ability_permission',
			'meta'                => $meta( true ),
		)
	);

	wp_register_ability(
		'event-artwork-generator/list-landmarks',
		array(
			'label'               => __( 'List landmarks', 'event-artwork-generator' ),
			'description'         => 'Lists the landmark silhouettes available for the artwork background. Use it to resolve the landmark of create-event.',
			'category'            => 'event-artwork-generator',
			'input_schema'        => $search_schema( 'landmark name, in any generator language' ),
			'output_schema'       => array(
				'type'  => 'array',
				'items' => array(
					'type'       => 'object',
					'properties' => array(
						'id'   => array( 'type' => 'string' ),
						'name' => array( 'type' => 'string' ),
					),
				),
			),
			'execute_callback'    => 'wpbr_artes_ability_list_landmarks',
			'permission_callback' => 'wpbr_artes_ability_permission',
			'meta'                => $meta( true ),
		)
	);

	wp_register_ability(
		'event-artwork-generator/list-formats',
		array(
			'label'               => __( 'List artwork formats', 'event-artwork-generator' ),
			'description'         => 'Lists the artwork sizes in pixels and the networks each one is for. Use it to tell the user which size fits a network, or to resolve the format of create-event. The images are downloaded in the generator.',
			'category'            => 'event-artwork-generator',
			'input_schema'        => $search_schema( 'format name or network, e.g. instagram' ),
			'output_schema'       => array(
				'type'  => 'array',
				'items' => array(
					'type'       => 'object',
					'properties' => array(
						'id'       => array( 'type' => 'string' ),
						'name'     => array( 'type' => 'string' ),
						'use'      => array( 'type' => 'string' ),
						'width'    => array( 'type' => 'integer' ),
						'height'   => array( 'type' => 'integer' ),
						'networks' => array(
							'type'  => 'array',
							'items' => array( 'type' => 'string' ),
						),
					),
				),
			),
			'execute_callback'    => 'wpbr_artes_ability_list_formats',
			'permission_callback' => 'wpbr_artes_ability_permission',
			'meta'                => $meta( true ),
		)
	);

	$time_pattern = '^([01][0-9]|2[0-3]):[0-5][0-9]$';

	wp_register_ability(
		'event-artwork-generator/create-event',
		array(
			'label'               => __( 'Create event artwork', 'event-artwork-generator' ),
			'description'         => 'Creates a meetup event draft and returns a link that opens the generator filled in with it, ready to review and download. Nothing is stored on the site or published to Meetup.com: the draft travels in the link, so give the user the complete, unmodified URL. Speaker photos and logos are added by the user in the generator. Only use facts the user supplied; ask for missing required ones.',
			'category'            => 'event-artwork-generator',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'city'        => array_merge( $text( 'City ID or name from list-cities; any other city name also works.', 100 ), array( 'minLength' => 1 ) ),
					'title'       => array_merge( $text( 'Meetup theme/title.', 90 ), array( 'minLength' => 1 ) ),
					'date'        => array(
						'type'        => 'string',
						'description' => 'Event date, YYYY-MM-DD.',
						'pattern'     => '^[0-9]{4}-[0-9]{2}-[0-9]{2}$',
					),
					'time'        => array(
						'type'        => 'string',
						'description' => 'Local start time, 24-hour HH:MM.',
						'pattern'     => $time_pattern,
					),
					'tz'          => $text( 'Displayed time zone abbreviation, e.g. BRT; defaults to the city one. No time conversion.', 6 ),
					'time2'       => array(
						'type'        => 'string',
						'description' => 'Optional second time HH:MM, e.g. the same time in another time zone.',
						'pattern'     => $time_pattern,
					),
					'tz2'         => $text( 'Time zone abbreviation of the second time.', 6 ),
					'mode'        => array(
						'type'        => 'string',
						'enum'        => array( 'presencial', 'online' ),
						'description' => 'In-person (presencial) or online event; defaults to the usual one for the community.',
					),
					'edition'     => $text( 'Edition number.', 6 ),
					'description' => $text( 'Event description.', 200 ),
					'highlight'   => $text( 'Footer highlight, e.g. "Free event". Left out when not supplied.', 60 ),
					'venue'       => $text( 'Venue and address, for in-person events.', 140 ),
					'showVenue'   => array(
						'type'        => 'boolean',
						'description' => 'Show the venue on the artwork. Defaults to false.',
					),
					'link'        => $text( 'Registration URL, http or https.', 1000 ),
					'talks'       => array(
						'type'     => 'array',
						'maxItems' => 20,
						'items'    => array(
							'type'                 => 'object',
							'properties'           => array(
								'title'   => $text( 'Talk title.', 80 ),
								'speaker' => $text( 'Speaker name.', 60 ),
							),
							'required'             => array( 'title', 'speaker' ),
							'additionalProperties' => false,
						),
					),
					'sponsors'    => array(
						'type'        => 'array',
						'description' => 'Supporter and sponsor names.',
						'maxItems'    => 20,
						'items'       => $text( 'Name.', 40 ),
					),
					'theme'       => array(
						'type'        => 'string',
						'enum'        => array( 'light', 'dark' ),
						'description' => 'Artwork colors. Defaults to light.',
					),
					'landmark'    => $text( 'Landmark ID from list-landmarks, or "none"; defaults to the city one.', 100 ),
					'format'      => $text( 'Format ID from list-formats to show first, e.g. the one for the network the user mentioned. The others stay available.', 100 ),
					'language'    => array(
						'type'        => 'string',
						'enum'        => array_keys( wpbr_artes_languages() ),
						'description' => 'Language of the generator and of the announcement texts when the link opens. Set it to the language of the event; defaults to the browser language of whoever opens the link.',
					),
				),
				'required'             => array( 'city', 'title', 'date', 'time' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array(
				'type'       => 'object',
				'properties' => array(
					'url'            => array(
						'type'        => 'string',
						'description' => 'Link that opens the generator with this event. If the browser already has a draft, it asks before replacing it.',
					),
					'known_city'     => array(
						'type'        => 'boolean',
						'description' => 'False when the city is not in list-cities and generic defaults apply.',
					),
					'warnings'       => array(
						'type'        => 'array',
						'items'       => array(
							'type' => 'string',
							'enum' => array( 'past_date', 'assumed_time_zone' ),
						),
						'description' => 'Points to confirm with the user before they use the link. past_date: the date has already passed. assumed_time_zone: the city is unknown and no tz was supplied, so the artwork shows BRT.',
					),
					'missing_fields' => array(
						'type'        => 'array',
						'items'       => array( 'type' => 'string' ),
						'description' => 'Optional facts that will show up as [placeholders] in the announcement texts.',
					),
				),
				'required'   => array( 'url', 'known_city', 'warnings', 'missing_fields' ),
			),
			'execute_callback'    => 'wpbr_artes_ability_create_event',
			'permission_callback' => 'wpbr_artes_ability_permission',
			// Stores nothing, but not marked readonly: that would make REST take
			// the event as GET parameters, which end up in server logs.
			'meta'                => $meta( false ),
		)
	);
}
add_action( 'wp_abilities_api_init', 'wpbr_artes_register_abilities' );

/**
 * Open to everyone, like the generator: the catalogs are printed on its public
 * page, and create-event only validates its input and stores nothing. Visitors
 * without an account need it for the create_event WebMCP tool.
 *
 * @return bool
 */
function wpbr_artes_ability_permission() {
	return true;
}

/**
 * What assets/js/webmcp.js needs to offer create-event as a browser tool.
 *
 * @return array|null Null when abilities are not available.
 */
function wpbr_artes_create_event_config() {
	$name = 'event-artwork-generator/create-event';
	if ( ! function_exists( 'wp_has_ability' ) || ! wp_has_ability( $name ) ) {
		return null;
	}
	$schema = wp_get_ability( $name )->get_input_schema();
	// It only changes the link; here the generator is already open in a language.
	unset( $schema['properties']['language'] );
	return array(
		'url'         => rest_url( 'wp-abilities/v1/abilities/' . $name . '/run' ),
		'inputSchema' => $schema,
	);
}

/**
 * Text without accents, case or punctuation, for comparisons.
 *
 * @param string $text Text.
 * @return string
 */
function wpbr_artes_normalize( $text ) {
	$text = strtolower( remove_accents( (string) $text ) );
	return trim( (string) preg_replace( '/[^\p{L}\p{N}]+/u', ' ', $text ) );
}

/**
 * Everything a catalog item can be called, normalized: its ID, its name in
 * every generator language, "Curitiba – PR" as the form shows it, and the
 * networks of a format.
 *
 * @param array $item Item of one of the list abilities.
 * @return string[]
 */
function wpbr_artes_item_names( $item ) {
	$names = array_merge( array( $item['id'] ), wpbr_artes_in_every_language( $item['name'] ) );
	if ( ! empty( $item['state'] ) ) {
		$names[] = $item['name'] . ' ' . $item['state'];
	}
	if ( ! empty( $item['networks'] ) ) {
		$names = array_merge( $names, $item['networks'] );
	}
	return array_map( 'wpbr_artes_normalize', $names );
}

/**
 * Keeps the items that match the `search` input: those of a state when it is
 * a state code, otherwise those with a name that contains it.
 *
 * @param array $items Items of one of the list abilities.
 * @param mixed $input Ability input.
 * @return array
 */
function wpbr_artes_filter_by_search( $items, $input ) {
	$input  = (array) $input;
	$search = isset( $input['search'] ) ? wpbr_artes_normalize( $input['search'] ) : '';
	if ( '' === $search ) {
		return $items;
	}

	$in_state = array_filter(
		$items,
		function ( $item ) use ( $search ) {
			return isset( $item['state'] ) && wpbr_artes_normalize( $item['state'] ) === $search;
		}
	);
	if ( $in_state ) {
		return array_values( $in_state );
	}

	return array_values(
		array_filter(
			$items,
			function ( $item ) use ( $search ) {
				foreach ( wpbr_artes_item_names( $item ) as $name ) {
					if ( false !== strpos( $name, $search ) ) {
						return true;
					}
				}
				return false;
			}
		)
	);
}

/**
 * Ability: lists the communities.
 *
 * @param mixed $input Ability input.
 * @return array
 */
function wpbr_artes_ability_list_cities( $input = array() ) {
	$cities = array();
	foreach ( wpbr_artes_get_cities() as $city ) {
		// Cities added by filters may leave keys out.
		$cities[] = array(
			'id'       => (string) $city['id'],
			'name'     => (string) $city['name'],
			'state'    => isset( $city['uf'] ) ? (string) $city['uf'] : '',
			'group'    => isset( $city['group'] ) ? (string) $city['group'] : '',
			'landmark' => isset( $city['landmark'] ) ? (string) $city['landmark'] : '',
			'tz'       => isset( $city['tz'] ) ? (string) $city['tz'] : '',
			'online'   => ! empty( $city['online'] ),
		);
	}
	return wpbr_artes_filter_by_search( $cities, $input );
}

/**
 * Ability: lists the landmarks.
 *
 * @param mixed $input Ability input.
 * @return array
 */
function wpbr_artes_ability_list_landmarks( $input = array() ) {
	$landmarks = array();
	foreach ( wpbr_artes_get_landmarks() as $id => $landmark ) {
		$landmarks[] = array(
			'id'   => (string) $id,
			'name' => (string) $landmark['name'],
		);
	}
	return wpbr_artes_filter_by_search( $landmarks, $input );
}

/**
 * Ability: lists the artwork formats.
 *
 * @param mixed $input Ability input.
 * @return array
 */
function wpbr_artes_ability_list_formats( $input = array() ) {
	$formats = array();
	foreach ( wpbr_artes_get_formats() as $format ) {
		// Formats added by filters may leave keys out.
		$formats[] = array(
			'id'       => (string) $format['id'],
			'name'     => (string) $format['label'],
			'use'      => isset( $format['hint'] ) ? (string) $format['hint'] : '',
			'width'    => (int) $format['width'],
			'height'   => (int) $format['height'],
			'networks' => isset( $format['networks'] ) ? array_values( (array) $format['networks'] ) : array(),
		);
	}
	return wpbr_artes_filter_by_search( $formats, $input );
}

/**
 * Ability: validates an event and returns a link to the generator with it.
 *
 * The event goes in the URL fragment, which browsers do not send to the
 * server. assets/js/app.js reads it (importFromLink).
 *
 * @param array $input Ability input, already validated against the schema.
 * @return array|WP_Error
 */
function wpbr_artes_ability_create_event( $input ) {
	$page_id = (int) get_option( 'wpbr_artes_page_id' );
	if ( ! $page_id || 'publish' !== get_post_status( $page_id ) ) {
		return new WP_Error( 'wpbr_artes_not_initialized', 'The generator page is missing or not published. Ask an administrator to reactivate the plugin.' );
	}

	// Without a status, REST answers 500, as if retrying could help.
	$bad_input = array( 'status' => 400 );

	foreach ( array( 'city', 'title' ) as $field ) {
		if ( '' === trim( $input[ $field ] ) ) {
			return new WP_Error( 'wpbr_artes_missing_' . $field, "Supply the event $field.", $bad_input );
		}
	}

	list( $year, $month, $day ) = array_map( 'intval', explode( '-', $input['date'] ) );
	if ( ! checkdate( $month, $day, $year ) ) {
		return new WP_Error( 'wpbr_artes_invalid_date', 'The date does not exist in the calendar. Ask for a valid date (YYYY-MM-DD).', $bad_input );
	}

	if ( ! empty( $input['link'] ) ) {
		$link = wp_parse_url( $input['link'] );
		if ( empty( $link['host'] ) || empty( $link['scheme'] ) || ! in_array( strtolower( $link['scheme'] ), array( 'http', 'https' ), true ) ) {
			return new WP_Error( 'wpbr_artes_invalid_link', 'Supply a complete http or https registration URL.', $bad_input );
		}
	}

	if ( isset( $input['landmark'] ) ) {
		if ( 'none' === $input['landmark'] ) {
			$input['landmark'] = '';
		} elseif ( ! isset( wpbr_artes_get_landmarks()[ $input['landmark'] ] ) ) {
			return new WP_Error( 'wpbr_artes_invalid_landmark', 'Unknown landmark. Use an ID from list-landmarks, or "none".', $bad_input );
		}
	}

	if ( isset( $input['format'] ) && ! in_array( $input['format'], array_column( wpbr_artes_get_formats(), 'id' ), true ) ) {
		return new WP_Error( 'wpbr_artes_invalid_format', 'Unknown format. Use an ID from list-formats.', $bad_input );
	}

	$known  = null;
	$wanted = wpbr_artes_normalize( $input['city'] );
	foreach ( wpbr_artes_ability_list_cities() as $city ) {
		if ( in_array( $wanted, wpbr_artes_item_names( $city ), true ) ) {
			$known         = $city;
			$input['city'] = $city['id'];
			break;
		}
	}

	$pairs = array();
	foreach ( array( 'city', 'title', 'date', 'time', 'tz', 'time2', 'tz2', 'mode', 'edition', 'description', 'highlight', 'venue', 'showVenue', 'link', 'theme', 'landmark', 'format' ) as $field ) {
		if ( isset( $input[ $field ] ) ) {
			$pairs[] = array( $field, 'showVenue' === $field ? (string) (int) rest_sanitize_boolean( $input[ $field ] ) : trim( $input[ $field ] ) );
		}
	}
	// Repeated in order: the first talkTitle goes with the first talkSpeaker.
	foreach ( isset( $input['talks'] ) ? $input['talks'] : array() as $talk ) {
		$pairs[] = array( 'talkTitle', trim( $talk['title'] ) );
		$pairs[] = array( 'talkSpeaker', trim( $talk['speaker'] ) );
	}
	foreach ( isset( $input['sponsors'] ) ? $input['sponsors'] : array() as $sponsor ) {
		$pairs[] = array( 'sponsor', trim( $sponsor ) );
	}
	$query = array();
	foreach ( $pairs as $pair ) {
		$query[] = $pair[0] . '=' . rawurlencode( $pair[1] );
	}

	$mode     = isset( $input['mode'] ) ? $input['mode'] : ( $known && $known['online'] ? 'online' : 'presencial' );
	$expected = 'online' === $mode ? array( 'link' ) : array( 'link', 'venue' );
	$missing  = array();
	foreach ( $expected as $field ) {
		if ( ! isset( $input[ $field ] ) || '' === trim( $input[ $field ] ) ) {
			$missing[] = $field;
		}
	}

	$warnings = array();
	// Compared with the time zone furthest behind (UTC-12), so an event happening today is never late.
	if ( $input['date'] < gmdate( 'Y-m-d', time() - 12 * HOUR_IN_SECONDS ) ) {
		$warnings[] = 'past_date';
	}
	// An empty tz is a choice: the artwork then shows the time alone.
	if ( ! $known && ! isset( $input['tz'] ) ) {
		$warnings[] = 'assumed_time_zone';
	}

	$page = get_permalink( $page_id );
	if ( isset( $input['language'] ) ) {
		$page = add_query_arg( 'wpbr_lang', $input['language'], $page );
	}

	return array(
		'url'            => $page . '#event?' . implode( '&', $query ),
		'known_city'     => null !== $known,
		'warnings'       => $warnings,
		'missing_fields' => $missing,
	);
}
