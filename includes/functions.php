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

if ( ! function_exists( 'gemml_feature_flags' ) ) {
	/**
	 * The full map of Pro feature flags. Free ships them all `false`;
	 * gem-multilingual-pro flips them `true` via the `gemml_feature_flags` filter
	 * (gated on `gemml_pro_license_valid`). React reads this via
	 * `window.gemml.features`; PHP reads individual flags via `gemml_feature()`.
	 *
	 * @return array<string,bool>
	 */
	function gemml_feature_flags() {
		$defaults = [
			'woocommerce'         => false,
			'seo_advanced'        => false, // Yoast/RankMath bridges + per-translation meta.
			'country_variants'    => false,
			'custom_fields'       => false, // Custom fields / ACF translation.
			'revisions'           => false,
			'translators'         => false, // Translator management.
			'import_export'       => false, // XLIFF / CSV.
			'email_locale'        => false, // Transactional email locale switch.
		];
		return (array) apply_filters( 'gemml_feature_flags', $defaults );
	}
}

if ( ! function_exists( 'gemml_feature' ) ) {
	/**
	 * Is a Pro feature available (Pro active + licensed)?
	 *
	 * @param string $key Flag key from {@see gemml_feature_flags()}.
	 * @return bool
	 */
	function gemml_feature( $key ) {
		$flags = gemml_feature_flags();
		return ! empty( $flags[ $key ] );
	}
}

if ( ! function_exists( 'gemml_flush_rewrite_rules' ) ) {
	/**
	 * Schedule a rewrite-rules flush at the next `init`.
	 */
	function gemml_flush_rewrite_rules() {
		// Keep this flag off the autoload cache — it's only read at `init`.
		if ( false === get_option( 'gemml_required_rewrite_flush', false ) ) {
			add_option( 'gemml_required_rewrite_flush', 'yes', '', false );
			return;
		}
		update_option( 'gemml_required_rewrite_flush', 'yes' );
	}
}
