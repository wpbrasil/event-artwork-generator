<?php
/**
 * Plugin Name:       Event Artwork Generator
 * Description:       Standardized artwork and announcement texts for WordPress community meetups (Meetup.com, Facebook, Instagram, LinkedIn, X and WhatsApp).
 * Version:           1.5.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Author:            Caio Ferreira and the WordPress Brasil community
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       event-artwork-generator
 * Domain Path:       /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'WPBR_ARTES_VERSION', '1.5.0' );
define( 'WPBR_ARTES_FILE', __FILE__ );
define( 'WPBR_ARTES_URL', plugin_dir_url( __FILE__ ) );
define( 'WPBR_ARTES_PATH', plugin_dir_path( __FILE__ ) );
define( 'WPBR_ARTES_SLUG', 'event-artwork-generator' );
define( 'WPBR_ARTES_SHORTCODE', 'event_artwork_generator' );
// Shortcode of versions before 1.5.0, still used by pages they created.
define( 'WPBR_ARTES_OLD_SHORTCODE', 'meetup_artwork_generator' );

require_once WPBR_ARTES_PATH . 'includes/i18n.php';
require_once WPBR_ARTES_PATH . 'includes/cities.php';
require_once WPBR_ARTES_PATH . 'includes/generator.php';

/**
 * On activation, creates the generator page. The site front page is only
 * changed when an administrator asks for it (see wpbr_artes_set_front_page()).
 */
function wpbr_artes_activate_site() {
	$page_id = (int) get_option( 'wpbr_artes_page_id' );

	if ( ! $page_id || ! get_post( $page_id ) || 'trash' === get_post_status( $page_id ) ) {
		$page_id = wp_insert_post(
			array(
				'post_type'    => 'page',
				'post_status'  => 'publish',
				'post_title'   => __( 'Event Artwork Generator', 'event-artwork-generator' ),
				'post_name'    => 'gerador-de-artes',
				'post_content' => '<!-- wp:shortcode -->[' . WPBR_ARTES_SHORTCODE . ']<!-- /wp:shortcode -->',
			)
		);
		if ( ! $page_id || is_wp_error( $page_id ) ) {
			return;
		}
		update_option( 'wpbr_artes_page_id', $page_id );
	}
}

/**
 * Whether the generator page can become the front page: it is published and
 * is not the front page yet.
 *
 * @return bool
 */
function wpbr_artes_can_set_front_page() {
	$page_id = (int) get_option( 'wpbr_artes_page_id' );
	return $page_id && 'publish' === get_post_status( $page_id )
		&& ( (int) get_option( 'page_on_front' ) !== $page_id || 'page' !== get_option( 'show_on_front' ) );
}

/**
 * Makes the generator page the front page. The previous front page settings
 * are kept so deactivation can restore them.
 */
function wpbr_artes_set_front_page() {
	if ( ! wpbr_artes_can_set_front_page() ) {
		return;
	}
	update_option(
		'wpbr_artes_previous_front',
		array(
			'show_on_front' => get_option( 'show_on_front' ),
			'page_on_front' => (int) get_option( 'page_on_front' ),
		)
	);
	update_option( 'show_on_front', 'page' );
	update_option( 'page_on_front', (int) get_option( 'wpbr_artes_page_id' ) );
}

/**
 * Handles the "Use as front page" link on the Plugins screen.
 */
function wpbr_artes_handle_set_front_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to change the front page.', 'event-artwork-generator' ), '', array( 'response' => 403 ) );
	}
	check_admin_referer( 'wpbr_artes_set_front_page' );
	wpbr_artes_set_front_page();
	wp_safe_redirect( home_url( '/' ) );
	exit;
}
add_action( 'admin_post_wpbr_artes_set_front_page', 'wpbr_artes_handle_set_front_page' );

/**
 * Runs activation on the current site or across all sites when network-activated.
 *
 * @param bool $network_wide Whether the plugin is being network-activated.
 */
function wpbr_artes_activate( $network_wide = false ) {
	if ( is_multisite() && $network_wide ) {
		$sites = get_sites(
			array(
				'fields' => 'ids',
				'number' => 0,
			)
		);
		foreach ( $sites as $site_id ) {
			switch_to_blog( (int) $site_id );
			wpbr_artes_activate_site();
			restore_current_blog();
		}
		return;
	}
	wpbr_artes_activate_site();
}
register_activation_hook( __FILE__, 'wpbr_artes_activate' );

/**
 * Restores the previous front page if the generator is still the front page.
 */
function wpbr_artes_deactivate_site() {
	$page_id  = (int) get_option( 'wpbr_artes_page_id' );
	$previous = get_option( 'wpbr_artes_previous_front' );

	if ( $page_id && (int) get_option( 'page_on_front' ) === $page_id && is_array( $previous ) ) {
		update_option( 'show_on_front', $previous['show_on_front'] );
		update_option( 'page_on_front', $previous['page_on_front'] );
	}
	delete_option( 'wpbr_artes_previous_front' );
}

/**
 * Runs deactivation on the current site or across all sites when network-deactivated.
 *
 * @param bool $network_wide Whether the plugin is being network-deactivated.
 */
function wpbr_artes_deactivate( $network_wide = false ) {
	if ( is_multisite() && $network_wide ) {
		$sites = get_sites(
			array(
				'fields' => 'ids',
				'number' => 0,
			)
		);
		foreach ( $sites as $site_id ) {
			switch_to_blog( (int) $site_id );
			wpbr_artes_deactivate_site();
			restore_current_blog();
		}
		return;
	}
	wpbr_artes_deactivate_site();
}
register_deactivation_hook( __FILE__, 'wpbr_artes_deactivate' );

/**
 * Whether the current request shows the generator page created by the plugin.
 *
 * @return bool
 */
function wpbr_artes_is_generator_page() {
	$page_id = (int) get_option( 'wpbr_artes_page_id' );
	return $page_id && is_page( $page_id );
}

/**
 * Whether the current request shows the generator (its page or the shortcode).
 *
 * @return bool
 */
function wpbr_artes_is_generator_view() {
	$is_view = wpbr_artes_is_generator_page();
	if ( ! $is_view ) {
		$post    = get_post();
		$is_view = is_singular() && $post && ( has_shortcode( $post->post_content, WPBR_ARTES_SHORTCODE ) || has_shortcode( $post->post_content, WPBR_ARTES_OLD_SHORTCODE ) );
	}
	return (bool) apply_filters( 'wpbr_artes_is_generator_view', $is_view );
}

/**
 * The generator page uses its own full-width template, independent of the theme.
 *
 * @param string $template Template chosen by WordPress.
 * @return string
 */
function wpbr_artes_template_include( $template ) {
	if ( wpbr_artes_is_generator_page() ) {
		return WPBR_ARTES_PATH . 'templates/generator-page.php';
	}
	return $template;
}
add_filter( 'template_include', 'wpbr_artes_template_include', 99 );

/**
 * Loads the assets wherever the generator is shown.
 */
function wpbr_artes_maybe_enqueue() {
	if ( wpbr_artes_is_generator_view() ) {
		wpbr_artes_enqueue_assets();
	}
}
add_action( 'wp_enqueue_scripts', 'wpbr_artes_maybe_enqueue' );

/**
 * Enqueues styles, scripts and the community data.
 */
function wpbr_artes_enqueue_assets() {
	if ( wp_script_is( 'wpbr-artes-app', 'enqueued' ) ) {
		return;
	}

	wp_enqueue_style( 'dashicons' );
	wp_enqueue_style( 'wpbr-artes-fonts', WPBR_ARTES_URL . 'assets/css/fonts.css', array(), WPBR_ARTES_VERSION );
	wp_enqueue_style( 'wpbr-artes', WPBR_ARTES_URL . 'assets/css/generator.css', array( 'wpbr-artes-fonts', 'dashicons' ), WPBR_ARTES_VERSION );

	$script_args = array(
		'in_footer' => true,
		'strategy'  => 'defer',
	);

	wp_enqueue_script( 'wpbr-artes-renderer', WPBR_ARTES_URL . 'assets/js/renderer.js', array(), WPBR_ARTES_VERSION, $script_args );
	wp_enqueue_script( 'wpbr-artes-copy', WPBR_ARTES_URL . 'assets/js/copy.js', array(), WPBR_ARTES_VERSION, $script_args );
	wp_enqueue_script( 'wpbr-artes-webmcp', WPBR_ARTES_URL . 'assets/js/webmcp.js', array(), WPBR_ARTES_VERSION, $script_args );
	wp_enqueue_script( 'wpbr-artes-app', WPBR_ARTES_URL . 'assets/js/app.js', array( 'wpbr-artes-renderer', 'wpbr-artes-copy', 'wpbr-artes-webmcp' ), WPBR_ARTES_VERSION, $script_args );

	$config_json = wp_json_encode(
		array(
			'cities'    => wpbr_artes_get_cities(),
			'landmarks' => wpbr_artes_get_landmarks(),
			'formats'   => wpbr_artes_get_formats(),
			'locale'    => str_replace( '_', '-', wpbr_artes_current_language() ),
			'i18n'      => wpbr_artes_js_strings(),
		),
		JSON_HEX_TAG
	);

	wp_add_inline_script(
		'wpbr-artes-renderer',
		'window.wpbrArtes = ' . ( false !== $config_json ? $config_json : '{}' ) . ';',
		'before'
	);
}

/**
 * Shortcode: [event_artwork_generator] (or the old [meetup_artwork_generator]).
 * Works on any page or post.
 *
 * @return string
 */
function wpbr_artes_shortcode() {
	wpbr_artes_load_translations( wpbr_artes_current_language() );
	wpbr_artes_enqueue_assets();
	ob_start();
	wpbr_artes_render_generator();
	return ob_get_clean();
}
add_shortcode( WPBR_ARTES_SHORTCODE, 'wpbr_artes_shortcode' );
add_shortcode( WPBR_ARTES_OLD_SHORTCODE, 'wpbr_artes_shortcode' );

/**
 * Adds "Open generator" and "Use as front page" links on the Plugins screen.
 *
 * @param array $links Action links.
 * @return array
 */
function wpbr_artes_action_links( $links ) {
	if ( current_user_can( 'manage_options' ) && wpbr_artes_can_set_front_page() ) {
		$url = wp_nonce_url( admin_url( 'admin-post.php?action=wpbr_artes_set_front_page' ), 'wpbr_artes_set_front_page' );
		array_unshift( $links, '<a href="' . esc_url( $url ) . '">' . esc_html__( 'Use as front page', 'event-artwork-generator' ) . '</a>' );
	}
	$page_id = (int) get_option( 'wpbr_artes_page_id' );
	if ( $page_id && get_post( $page_id ) && 'trash' !== get_post_status( $page_id ) ) {
		array_unshift( $links, '<a href="' . esc_url( get_permalink( $page_id ) ) . '">' . esc_html__( 'Open generator', 'event-artwork-generator' ) . '</a>' );
	}
	return $links;
}
if ( is_admin() ) {
	add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), 'wpbr_artes_action_links' );
}

/**
 * Output formats. Filterable so communities can add new sizes.
 *
 * @return array
 */
function wpbr_artes_get_formats() {
	$formats = array(
		array(
			'id'     => 'meetup',
			'label'  => __( 'Meetup.com', 'event-artwork-generator' ),
			'hint'   => __( 'Event cover', 'event-artwork-generator' ),
			'width'  => 1920,
			'height' => 1080,
		),
		array(
			'id'     => 'facebook-evento',
			'label'  => __( 'Facebook', 'event-artwork-generator' ),
			'hint'   => __( 'Event cover', 'event-artwork-generator' ),
			'width'  => 1920,
			'height' => 1005,
		),
		array(
			'id'     => 'link',
			'label'  => __( 'Facebook / LinkedIn', 'event-artwork-generator' ),
			'hint'   => __( 'Link post', 'event-artwork-generator' ),
			'width'  => 1200,
			'height' => 630,
		),
		array(
			'id'     => 'x',
			'label'  => __( 'X (Twitter)', 'event-artwork-generator' ),
			'hint'   => __( 'Image post', 'event-artwork-generator' ),
			'width'  => 1600,
			'height' => 900,
		),
		array(
			'id'     => 'quadrado',
			'label'  => __( 'Square', 'event-artwork-generator' ),
			'hint'   => __( 'Instagram, Facebook and WhatsApp', 'event-artwork-generator' ),
			'width'  => 1080,
			'height' => 1080,
		),
		array(
			'id'     => 'retrato',
			'label'  => __( 'Portrait', 'event-artwork-generator' ),
			'hint'   => __( 'Instagram and Facebook feed', 'event-artwork-generator' ),
			'width'  => 1080,
			'height' => 1350,
		),
		array(
			'id'          => 'status',
			'label'       => __( 'Status / Stories', 'event-artwork-generator' ),
			'hint'        => __( 'WhatsApp and Instagram', 'event-artwork-generator' ),
			'width'       => 1080,
			'height'      => 1920,
			'safe_top'    => 250,
			'safe_bottom' => 250,
		),
	);

	return apply_filters( 'wpbr_artes_formats', $formats );
}
