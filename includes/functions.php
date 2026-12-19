<?php
/**
 * Global helper functions for GemMultilingual.
 *
 * @package GemMultilingual
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'gemml_table' ) ) {
	/**
	 * Get a fully-qualified GemMultilingual table name (with site db prefix).
	 *
	 * @param string $name Short table name (e.g. 'languages').
	 * @return string
	 */
	function gemml_table( $name ) {
		global $wpdb;
		return $wpdb->prefix . GEMML_DB_PREFIX . ltrim( $name, '_' );
	}
}

if ( ! function_exists( 'gemml_get_setting' ) ) {
	/**
	 * Read a setting from the cached global settings blob.
	 *
	 * @param string $key     Setting key.
	 * @param mixed  $default Default value.
	 * @return mixed
	 */
	function gemml_get_setting( $key, $default = null ) {
		if ( isset( $GLOBALS['gemml_settings']->$key ) ) {
			return $GLOBALS['gemml_settings']->$key;
		}
		return $default;
	}
}
