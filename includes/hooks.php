<?php
/**
 * Central hook wiring for GemMultilingual.
 *
 * Anything that needs to fire before the main dispatcher (e.g., text domain loading,
 * schema upgrades) is wired here.
 *
 * @package GemMultilingual
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'init', 'gemml_maybe_upgrade_schema' );
add_action( 'init', 'gemml_maybe_grant_caps', 11 );

if ( ! function_exists( 'gemml_maybe_upgrade_schema' ) ) {
	function gemml_maybe_upgrade_schema() {
		GemMultilingual\Database\Migrator::maybe_upgrade();
	}
}

if ( ! function_exists( 'gemml_maybe_grant_caps' ) ) {
	/**
	 * Grant translator cap to existing sites without re-activating. Tracked
	 * with a one-shot option so the role lookup runs only once.
	 */
	function gemml_maybe_grant_caps() {
		if ( 'yes' === get_option( 'gemml_caps_granted' ) ) {
			return;
		}
		( new GemMultilingual\Installer() )->add_capabilities();
		update_option( 'gemml_caps_granted', 'yes', false );
	}
}
