<?php
namespace GemMultilingual\I18n;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Translation\StringTranslator;

/**
 * Bridges translate.wordpress.org community translations into our own
 * `wp_gemml_string_translations` table so the admin sees them as
 * pre-existing translations rather than empty rows.
 *
 * On a per-package scan we:
 *   1. For every active non-default language, look for the WP.org-installed
 *      .mo file at `wp-content/languages/plugins/{slug}-{locale}.mo`.
 *   2. If present, parse it with WP core's `\MO` class.
 *   3. For each entry, look up our string row by source text + domain and,
 *      if we have NO existing translation yet, insert the community value
 *      with status `wp_org`. We NEVER clobber a user edit.
 *
 * Hosted-on-WP.org sniff is exposed as `is_hosted()` for the package-list
 * endpoint, with a 24h transient cache so we don't hit api.wordpress.org on
 * every request.
 */
class WporgImporter {

	const TRANSIENT_PREFIX = 'gemml_wporg_hosted_';
	const TRANSIENT_TTL    = DAY_IN_SECONDS;

	/**
	 * Pull every available WP.org translation for one package into our table.
	 *
	 * @param string   $domain    Plugin/theme text domain (e.g. 'woocommerce').
	 * @param string[] $locales   List of WP locales to try (e.g. ['es_ES', 'fr_FR']).
	 * @param string[] $codes     Matching active language codes for each locale,
	 *                            same order. ('es', 'fr')
	 * @return array{imported:int,locales:array<string,int>} per-locale counts.
	 */
	public static function import_for_package( $domain, array $locales, array $codes ) {
		$total       = 0;
		$per_locale  = [];

		// The domain and locale become part of a file name; reject anything that
		// could point outside wp-content/languages/plugins/.
		if ( ! preg_match( '/^[A-Za-z0-9_\-]+$/', (string) $domain ) ) {
			return [ 'imported' => 0, 'locales' => [] ];
		}

		foreach ( $locales as $i => $locale ) {
			$code    = strtolower( (string) ( $codes[ $i ] ?? '' ) );
			$mo_path = trailingslashit( WP_LANG_DIR ) . 'plugins/' . $domain . '-' . $locale . '.mo';
			if ( '' === $code || ! preg_match( '/^[a-z]{2,3}(_[A-Za-z0-9]+)*$/', (string) $locale ) || ! is_readable( $mo_path ) ) {
				$per_locale[ $locale ] = 0;
				continue;
			}

			$entries = self::read_mo( $mo_path );
			if ( ! $entries ) {
				$per_locale[ $locale ] = 0;
				continue;
			}

			$imported = 0;
			foreach ( $entries as $entry ) {
				$source      = $entry['source'];
				$translation = $entry['translation'];
				$context     = $entry['context'];
				if ( '' === $source || '' === $translation ) {
					continue;
				}
				$string_id = StringTranslator::register_string( $source, $domain, $context );
				if ( ! $string_id ) {
					continue;
				}
				if ( StringTranslator::has_translation( $string_id, $code ) ) {
					continue; // Never clobber an existing user/draft/wp_org row.
				}
				if ( StringTranslator::save_translation( $string_id, $code, $translation, 'wp_org' ) ) {
					$imported++;
				}
			}

			$per_locale[ $locale ] = $imported;
			$total                += $imported;
		}

		return [
			'imported' => $total,
			'locales'  => $per_locale,
		];
	}

	/**
	 * Read a compiled `.mo` file with WordPress's own translation loader.
	 *
	 * `WP_Translation_File` (WordPress 6.5+) is part of the bootstrap, so there is
	 * no core file to include. On older versions the legacy `MO` class is used
	 * when WordPress has already loaded it; otherwise nothing is imported.
	 *
	 * @param string $path Absolute path of the .mo file.
	 * @return array<int,array{source:string,context:string,translation:string}>
	 */
	private static function read_mo( $path ) {
		$out = [];

		if ( class_exists( 'WP_Translation_File', false ) ) {
			$file = \WP_Translation_File::create( $path );
			if ( ! $file ) {
				return [];
			}
			foreach ( $file->entries() as $key => $value ) {
				$key     = (string) $key;
				$context = '';
				$cut     = strpos( $key, "\x04" );
				if ( false !== $cut ) {
					$context = substr( $key, 0, $cut );
					$key     = substr( $key, $cut + 1 );
				}
				// Plural entries are "singular\0plural" => "form0\0form1"; keep the first.
				$out[] = [
					'source'      => (string) strtok( $key, "\0" ),
					'context'     => $context,
					'translation' => (string) strtok( (string) $value, "\0" ),
				];
			}
			return $out;
		}

		if ( class_exists( 'MO', false ) ) {
			$mo = new \MO();
			if ( ! $mo->import_from_file( $path ) ) {
				return [];
			}
			foreach ( $mo->entries as $entry ) {
				$out[] = [
					'source'      => (string) $entry->singular,
					'context'     => (string) ( $entry->context ?? '' ),
					'translation' => isset( $entry->translations[0] ) ? (string) $entry->translations[0] : '',
				];
			}
		}
		return $out;
	}

	/**
	 * Returns true when a plugin is hosted on wordpress.org/plugins/{slug}/.
	 * Cached for 24h. Themes use a separate sniff via the themes API.
	 *
	 * @param string $slug Plugin slug (e.g. 'woocommerce').
	 * @return bool
	 */
	public static function is_hosted_plugin( $slug ) {
		$slug = sanitize_key( $slug );
		if ( '' === $slug || ! self::lookups_enabled() ) {
			return false;
		}
		$cached = get_transient( self::TRANSIENT_PREFIX . 'plugin_' . $slug );
		if ( false !== $cached ) {
			return 'yes' === $cached;
		}
		$response = wp_remote_get(
			"https://api.wordpress.org/plugins/info/1.0/{$slug}.json",
			self::request_args()
		);
		$hosted = ! is_wp_error( $response ) && 200 === (int) wp_remote_retrieve_response_code( $response );
		set_transient( self::TRANSIENT_PREFIX . 'plugin_' . $slug, $hosted ? 'yes' : 'no', self::TRANSIENT_TTL );
		return $hosted;
	}

	/**
	 * Whether the plugin may ask api.wordpress.org if a package is hosted there.
	 * Return false from the filter to keep the Strings screen fully offline.
	 *
	 * @return bool
	 */
	private static function lookups_enabled() {
		return (bool) apply_filters( 'gemml_wporg_lookup_enabled', true );
	}

	/**
	 * WordPress adds the site URL to its default user agent. The lookup does not
	 * need it, so send the plugin name and version only.
	 *
	 * @return array
	 */
	private static function request_args() {
		return [
			'timeout'    => 4,
			'user-agent' => 'GemMultilingual/' . GEMML_VERSION,
		];
	}

	public static function is_hosted_theme( $slug ) {
		$slug = sanitize_key( $slug );
		if ( '' === $slug || ! self::lookups_enabled() ) {
			return false;
		}
		$cached = get_transient( self::TRANSIENT_PREFIX . 'theme_' . $slug );
		if ( false !== $cached ) {
			return 'yes' === $cached;
		}
		$response = wp_remote_get(
			"https://api.wordpress.org/themes/info/1.1/?action=theme_information&request[slug]={$slug}",
			self::request_args()
		);
		$ok = ! is_wp_error( $response ) && 200 === (int) wp_remote_retrieve_response_code( $response );
		// The themes endpoint returns 200 with a serialized PHP `false` body when
		// the slug isn't hosted, so check the payload too.
		if ( $ok ) {
			$body  = (string) wp_remote_retrieve_body( $response );
			$first = ltrim( $body );
			$ok    = '' !== $body && 'false' !== $first && 'null' !== $first && '{}' !== $first;
		}
		set_transient( self::TRANSIENT_PREFIX . 'theme_' . $slug, $ok ? 'yes' : 'no', self::TRANSIENT_TTL );
		return $ok;
	}

	public static function wp_org_url_for_plugin( $slug, $locale_or_code ) {
		$slug = sanitize_key( $slug );
		// translate.wordpress.org uses locale codes like es/ but the project
		// path tolerates both — pass through whatever the caller gives us.
		$path_lang = strtolower( str_replace( '_', '-', (string) $locale_or_code ) );
		return "https://translate.wordpress.org/projects/wp-plugins/{$slug}/dev/{$path_lang}/default/";
	}

	public static function wp_org_url_for_theme( $slug, $locale_or_code ) {
		$slug      = sanitize_key( $slug );
		$path_lang = strtolower( str_replace( '_', '-', (string) $locale_or_code ) );
		return "https://translate.wordpress.org/projects/wp-themes/{$slug}/{$path_lang}/default/";
	}
}
