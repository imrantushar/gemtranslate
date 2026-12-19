<?php
namespace GemMultilingual\Cli;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\I18n\PackGenerator;
use GemMultilingual\Language\Context;
use GemMultilingual\Language\LanguageRegistry;
use GemMultilingual\Migration\PolylangImporter;
use GemMultilingual\Migration\TranslatePressImporter;
use GemMultilingual\Migration\WpmlImporter;
use GemMultilingual\StringScanner\FileWalker;
use GemMultilingual\Translation\TranslationLoader;

/**
 * WP-CLI commands for GemMultilingual.
 *
 * Usage:
 *   wp gemml languages list
 *   wp gemml languages add es --locale=es_ES --name=Spanish
 *   wp gemml languages remove es
 *   wp gemml pack generate es_ES --target-lang=es
 *   wp gemml strings scan <target> (active_theme|all_plugins|/abs/path)
 *   wp gemml migrate <source> (wpml|polylang|translatepress)
 *
 * Each subcommand prints WP-CLI tables / lines and exits with an error code
 * on failure (so it composes well in shell scripts).
 */
class Command {

	public static function register() {
		if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
			return;
		}
		\WP_CLI::add_command( 'gemml', __CLASS__ );
	}

	/**
	 * Manage languages.
	 *
	 * ## OPTIONS
	 *
	 * <subcommand>
	 * : list | add | remove | default
	 *
	 * [<code>]
	 * : Language code (when subcommand is add / remove / default).
	 *
	 * [--locale=<locale>]
	 * [--name=<name>]
	 * [--native=<native>]
	 * [--rtl]
	 */
	public function languages( $args, $assoc ) {
		$sub = $args[0] ?? 'list';
		$registry = new LanguageRegistry();

		switch ( $sub ) {
			case 'list':
				$rows = array_map(
					fn( $r ) => [
						'code'    => $r['code'],
						'locale'  => $r['locale'],
						'name'    => $r['name'],
						'default' => $r['is_default'] ? 'yes' : '',
						'active'  => $r['active'] ? 'yes' : '',
					],
					$registry->all()
				);
				\WP_CLI\Utils\format_items( 'table', $rows, [ 'code', 'locale', 'name', 'default', 'active' ] );
				return;

			case 'add':
				$code = strtolower( (string) ( $args[1] ?? '' ) );
				if ( '' === $code ) {
					\WP_CLI::error( __( 'Missing language code.', 'gem-multilingual' ) );
				}
				$result = $registry->insert( [
					'code'        => $code,
					'locale'      => $assoc['locale'] ?? $code,
					'name'        => $assoc['name']   ?? $code,
					'native_name' => $assoc['native'] ?? ( $assoc['name'] ?? $code ),
					'is_rtl'      => ! empty( $assoc['rtl'] ) ? 1 : 0,
					'active'      => 1,
				] );
				if ( ! $result ) {
					/* translators: %s: language code. */
					\WP_CLI::error( sprintf( __( 'Could not add language \'%s\'.', 'gem-multilingual' ), $code ) );
				}
				/* translators: %s: language code. */
				\WP_CLI::success( sprintf( __( 'Language \'%s\' added.', 'gem-multilingual' ), $code ) );
				return;

			case 'remove':
				$code = strtolower( (string) ( $args[1] ?? '' ) );
				if ( '' === $code ) {
					\WP_CLI::error( __( 'Missing language code.', 'gem-multilingual' ) );
				}
				if ( ! $registry->delete( $code ) ) {
					/* translators: %s: language code. */
					\WP_CLI::error( sprintf( __( 'Could not remove \'%s\' (default language cannot be removed).', 'gem-multilingual' ), $code ) );
				}
				/* translators: %s: language code. */
				\WP_CLI::success( sprintf( __( 'Language \'%s\' removed.', 'gem-multilingual' ), $code ) );
				return;

			case 'default':
				$code = strtolower( (string) ( $args[1] ?? '' ) );
				if ( '' === $code ) {
					\WP_CLI::error( __( 'Missing language code.', 'gem-multilingual' ) );
				}
				if ( ! $registry->get( $code ) ) {
					/* translators: %s: language code. */
					\WP_CLI::error( sprintf( __( 'Language \'%s\' not found.', 'gem-multilingual' ), $code ) );
				}
				$registry->set_default( $code );
				/* translators: %s: language code. */
				\WP_CLI::success( sprintf( __( 'Default language set to \'%s\'.', 'gem-multilingual' ), $code ) );
				return;

			default:
				\WP_CLI::error( sprintf( /* translators: %s: subcommand name. */ __( 'Unknown subcommand \'%s\'.', 'gem-multilingual' ), $sub ) );
		}
	}

	/**
	 * Generate / list / delete plugin translation packs.
	 *
	 * ## OPTIONS
	 *
	 * <subcommand>
	 * : list | generate <locale> | delete <locale>
	 *
	 * [--target-lang=<code>]
	 * : Language code to build the pack from. Defaults to the language
	 *   code derived from <locale> (es_ES -> es).
	 */
	public function pack( $args, $assoc ) {
		$sub = $args[0] ?? 'list';

		if ( 'list' === $sub ) {
			$rows = array_map(
				fn( $p ) => [
					'locale' => $p['locale'],
					'po'     => $p['po'] ? 'yes' : '',
					'mo'     => $p['mo'] ? 'yes' : '',
					'json'   => $p['json'],
				],
				array_values( PackGenerator::status() )
			);
			\WP_CLI\Utils\format_items( 'table', $rows, [ 'locale', 'po', 'mo', 'json' ] );
			return;
		}

		$locale = (string) ( $args[1] ?? '' );
		if ( '' === $locale ) {
			\WP_CLI::error( __( 'Missing <locale>.', 'gem-multilingual' ) );
		}

		if ( 'generate' === $sub ) {
			$target = $assoc['target-lang'] ?? strtolower( explode( '_', $locale )[0] );
			/* translators: %s: locale. */
			\WP_CLI::log( sprintf( __( 'Generating %s from existing translations…', 'gem-multilingual' ), $locale ) );
			$result = PackGenerator::generate( $target, $locale );
			if ( is_wp_error( $result ) ) {
				\WP_CLI::error( $result->get_error_message() );
			}
			/* translators: 1: translated count, 2: total count, 3: locale. */
			\WP_CLI::success( sprintf( __( '%1$d/%2$d strings translated into %3$s.', 'gem-multilingual' ), $result['written'], $result['total'], $result['locale'] ) );
			return;
		}

		if ( 'delete' === $sub ) {
			$removed = PackGenerator::delete( $locale );
			/* translators: 1: number of files, 2: locale. */
			\WP_CLI::success( sprintf( __( 'Removed %1$d file(s) for %2$s.', 'gem-multilingual' ), $removed, $locale ) );
			return;
		}

		\WP_CLI::error( sprintf( /* translators: %s: subcommand name. */ __( 'Unknown subcommand \'%s\'.', 'gem-multilingual' ), $sub ) );
	}

	/**
	 * Scan a theme or plugin directory for translatable strings.
	 *
	 * ## OPTIONS
	 *
	 * <target>
	 * : active_theme | all_plugins | /abs/path/to/dir
	 */
	public function strings( $args ) {
		$sub = $args[0] ?? '';
		if ( 'scan' !== $sub ) {
			\WP_CLI::error( __( 'Usage: wp gemml strings scan <target>', 'gem-multilingual' ) );
		}
		$target = $args[1] ?? '';
		switch ( $target ) {
			case 'active_theme':
				$dir = get_template_directory();
				break;
			case 'all_plugins':
				$dir = WP_PLUGIN_DIR;
				break;
			default:
				$dir = $target;
				if ( ! is_dir( $dir ) ) {
					/* translators: %s: path. */
					\WP_CLI::error( sprintf( __( 'Target \'%s\' is not a directory.', 'gem-multilingual' ), $target ) );
				}
		}
		$result = FileWalker::scan_directory( $dir );
		/* translators: 1: number of files, 2: number of strings. */
		\WP_CLI::success( sprintf( __( 'Scanned %1$d files; %2$d strings registered.', 'gem-multilingual' ), $result['files'], $result['strings'] ) );
	}

	/**
	 * Import translations from another multilingual plugin.
	 *
	 * ## OPTIONS
	 *
	 * <source>
	 * : wpml | polylang | translatepress
	 */
	public function migrate( $args ) {
		$source = $args[0] ?? '';
		switch ( $source ) {
			case 'wpml':
				$result = WpmlImporter::run();
				break;
			case 'polylang':
				$result = PolylangImporter::run();
				break;
			case 'translatepress':
				$result = TranslatePressImporter::run();
				break;
			default:
				/* translators: %s: source plugin key. */
				\WP_CLI::error( sprintf( __( 'Unknown source \'%s\'.', 'gem-multilingual' ), $source ) );
		}
		if ( ! $result->detected ) {
			\WP_CLI::error( implode( ' ', $result->errors ) ?: sprintf( /* translators: %s: source plugin key. */ __( '%s not detected on this site.', 'gem-multilingual' ), $source ) );
		}
		\WP_CLI\Utils\format_items( 'table', [ $result->to_array() ], [ 'source', 'languages', 'posts', 'terms', 'strings', 'skipped' ] );
		\WP_CLI::success( __( 'Import complete.', 'gem-multilingual' ) );
	}
}
