<?php
/**
 * Removes the plugin options. The generator page is left in place because
 * it is site content; deactivation already restored the previous front page.
 *
 * @package event-artwork-generator
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

/**
 * Removes plugin options for a single site.
 */
function wpbr_artes_uninstall_site() {
	delete_option( 'wpbr_artes_page_id' );
	delete_option( 'wpbr_artes_previous_front' );
}

if ( is_multisite() ) {
	$wpbr_artes_site_ids = get_sites(
		array(
			'fields' => 'ids',
			'number' => 0,
		)
	);
	foreach ( $wpbr_artes_site_ids as $wpbr_artes_site_id ) {
		switch_to_blog( (int) $wpbr_artes_site_id );
		wpbr_artes_uninstall_site();
		restore_current_blog();
	}
} else {
	wpbr_artes_uninstall_site();
}
