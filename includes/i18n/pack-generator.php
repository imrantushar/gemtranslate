<?php
namespace GemMultilingual\I18n;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Translation\StringTranslator;

/**
 * Builds a PO / MO export of one text domain from the saved translations.
 *
 * The files are built in memory and returned to the caller, which sends them to
 * the browser as a download. Nothing is written to disk: the plugin serves its
 * saved translations from the database ({@see StringTranslator}).
 */
class PackGenerator {

	/**
	 * @param string $target_lang Target language code (e.g. 'es').
	 * @param string $locale      WP locale (e.g. 'es_ES'). Used in the file names.
	 * @param string $domain      Text domain to export.
	 * @param string $exclude_status Skip rows with this status. `wp_org` gives the
	 *                               PO meant for translate.wordpress.org, so no
	 *                               MO is built for it.
	 * @return array{written:int,total:int,locale:string,domain:string,files:array<int,array{name:string,content:string}>}|\WP_Error
	 *         File contents are base64 encoded (an MO file is binary).
	 */
	public static function generate( $target_lang, $locale, $domain, $exclude_status = '' ) {
		if ( ! preg_match( '/^[a-z]{2,3}(_[A-Za-z0-9]+)*$/', (string) $locale ) ) {
			return new \WP_Error( 'gemml_bad_locale', __( 'Invalid locale.', 'gem-multilingual' ), [ 'status' => 422 ] );
		}
		if ( ! preg_match( '/^[A-Za-z0-9_\-]+$/', (string) $domain ) ) {
			return new \WP_Error( 'gemml_bad_domain', __( 'Invalid text domain.', 'gem-multilingual' ), [ 'status' => 422 ] );
		}

		$listing = StringTranslator::list_strings( [
			'domain'   => $domain,
			'lang'     => $target_lang,
			'page'     => 1,
			'per_page' => 10000,
		] );
		$rows = $listing['rows'] ?? [];
		if ( empty( $rows ) ) {
			return new \WP_Error(
				'gemml_empty_domain',
				sprintf(
					/* translators: %s: text domain. */
					__( 'No strings registered for domain "%s". Run a scan first.', 'gem-multilingual' ),
					$domain
				),
				[ 'status' => 404 ]
			);
		}

		$entries = [];
		$written = 0;
		foreach ( $rows as $row ) {
			if ( '' !== $exclude_status && (string) ( $row['translation_status'] ?? '' ) === $exclude_status ) {
				continue;
			}
			$msgstr = (string) ( $row['translation'] ?? '' );
			if ( '' !== $msgstr ) {
				$written++;
			}
			$entries[] = [
				'msgid'      => (string) $row['source'],
				'msgstr'     => $msgstr,
				'context'    => (string) ( $row['context'] ?? '' ),
				'references' => '' !== (string) ( $row['file_ref'] ?? '' ) ? [ (string) $row['file_ref'] ] : [],
			];
		}

		$name  = $domain . '-' . $locale;
		$files = [ self::file( $name . '.po', self::build_po( $entries, $locale ) ) ];
		if ( 'wp_org' !== $exclude_status ) {
			$files[] = self::file( $name . '.mo', MoWriter::build( $entries ) );
		}

		return [
			'written' => $written,
			'total'   => count( $entries ),
			'locale'  => $locale,
			'domain'  => $domain,
			'files'   => $files,
		];
	}

	private static function file( $name, $contents ) {
		// Binary-safe transport inside the JSON response.
		// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
		return [ 'name' => $name, 'content' => base64_encode( $contents ) ];
	}

	private static function build_po( array $entries, $locale ) {
		$lines = [
			'msgid ""',
			'msgstr ""',
			'"Content-Type: text/plain; charset=UTF-8\\n"',
			'"Language: ' . self::escape( $locale ) . '\\n"',
			'"X-Generator: GemMultilingual Pack Generator\\n"',
			'',
		];

		foreach ( $entries as $e ) {
			foreach ( $e['references'] as $ref ) {
				$lines[] = '#: ' . str_replace( [ "\r", "\n" ], ' ', $ref );
			}
			if ( '' !== $e['context'] ) {
				$lines[] = 'msgctxt "' . self::escape( $e['context'] ) . '"';
			}
			$lines[] = 'msgid "' . self::escape( $e['msgid'] ) . '"';
			$lines[] = 'msgstr "' . self::escape( $e['msgstr'] ) . '"';
			$lines[] = '';
		}
		return implode( "\n", $lines );
	}

	private static function escape( $s ) {
		return strtr( $s, [
			'\\' => '\\\\',
			'"'  => '\\"',
			"\n" => '\\n',
			"\t" => '\\t',
			"\r" => '\\r',
		] );
	}
}
