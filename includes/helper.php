<?php
namespace GemMultilingual;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Helper {

	public static function table( $name ) {
		return gemml_table( $name );
	}

	public static function get_settings( $key, $default = null ) {
		return gemml_get_setting( $key, $default );
	}

	/**
	 * Ask for a rewrite-rule flush on the next full request.
	 *
	 * Flushing straight from the activation hook would write rules before other
	 * plugins and themes have registered their post types and taxonomies, so the
	 * stored rules would be incomplete. Setting the flag lets
	 * {@see \GemMultilingual\Database::maybe_flush_rewrite_rules()} flush once,
	 * after `init` has registered everything.
	 */
	public static function flush_rewrite_rules() {
		update_option( 'gemml_required_rewrite_flush', 'yes', false );
	}

	public static function get_time() {
		return current_time( 'mysql', true );
	}

	/**
	 * Sanitise markup supplied by a translator before it is stored.
	 *
	 * Translations are rendered on the front end as-is, so anything stored here
	 * is as trusted as post content. The translator role has no
	 * `unfiltered_html`, so for those users the value goes through `wp_kses_post`
	 * — the same filtering core applies to a contributor's post. Users who may
	 * already publish unfiltered HTML, and WP-CLI (operator-run), are left alone.
	 *
	 * @param mixed $value Raw translator input.
	 * @return string
	 */
	public static function sanitize_markup( $value ) {
		$value = (string) $value;
		$trust_cli = (bool) apply_filters( 'gemml_trust_cli_markup', defined( 'WP_CLI' ) && WP_CLI );
		if ( $trust_cli || current_user_can( 'unfiltered_html' ) ) {
			return $value;
		}
		return wp_kses_post( $value );
	}

	/**
	 * Output guard for a stored translation that is about to be printed.
	 *
	 * Translations are filtered when saved ({@see self::sanitize_markup()}), but a
	 * row can also arrive by another route (an import, another plugin, old data),
	 * so values are filtered again on the way out. Plain text, the common case,
	 * contains no tag and is returned untouched. Longer markup goes through the
	 * post allowlist. Sites that fully trust every writer of the translation
	 * tables can switch this off with `gemml_kses_translated_content`.
	 *
	 * @param mixed $value Stored translation.
	 * @return string
	 */
	public static function kses_output( $value ) {
		$value = (string) $value;
		if ( false === strpos( $value, '<' ) || ! apply_filters( 'gemml_kses_translated_content', true ) ) {
			return $value;
		}
		return wp_kses_post( $value );
	}

	public static function is_request( $type ) {
		switch ( $type ) {
			case 'admin':
				return is_admin();
			case 'ajax':
				return defined( 'DOING_AJAX' );
			case 'cron':
				return defined( 'DOING_CRON' );
			case 'rest':
				return defined( 'REST_REQUEST' );
			case 'frontend':
				return ( ! is_admin() || defined( 'DOING_AJAX' ) ) && ! defined( 'DOING_CRON' ) && ! defined( 'REST_REQUEST' );
		}
		return false;
	}
}
