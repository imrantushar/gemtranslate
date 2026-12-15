<?php
namespace GemTranslate\Translation;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemTranslate\Language\Context;
use GemTranslate\Language\CountryContext;

/**
 * Country-specific layouts: show visitors from a country (optionally only in
 * one language) a different template part, for example `footer-ca` instead of
 * `footer`. The alternate part is a normal template part built in the Site
 * Editor, so it keeps its own blocks and can be translated like any other.
 *
 * Page templates (archive, search, …) can be swapped the same way, so a language
 * gets its own design; their rules are keyed `template:theme//slug`.
 *
 * Rules are stored per template part id (`theme//slug`):
 *   [ 'theme//footer' => [ [ 'country' => 'CA', 'lang' => '', 'use' => 'theme//footer-ca' ], … ] ]
 */
class LayoutVariants {

	const OPTION = 'gtrans_layout_variants';

	/** Prefix of the rule keys that belong to page templates, not parts. */
	const TEMPLATE_KEY = 'template:';

	/** @var array<string,bool> Replacement template parts that exist, per request. */
	private static $exists = [];

	public static function init() {
		// Before LayoutTranslator (10), so the swapped part is what gets translated.
		$self = new self();
		add_filter( 'render_block_data', [ $self, 'swap' ], 5, 1 );
		// Late: by now core and other plugins have settled which template renders.
		add_filter( 'template_include', [ $self, 'swap_template' ], 1000 );
	}

	/**
	 * Show a language's own design instead of the page template core resolved.
	 * Core hands the resolved block template to its canvas through two globals.
	 */
	public function swap_template( $template ) {
		global $_wp_current_template_id, $_wp_current_template_content;
		if ( empty( $_wp_current_template_id ) ) {
			return $template;
		}
		$use = self::resolve( self::TEMPLATE_KEY . $_wp_current_template_id, CountryContext::current(), Context::current() );
		$tpl = null !== $use ? get_block_template( $use, 'wp_template' ) : null;
		if ( $tpl ) {
			$_wp_current_template_id      = $tpl->id;
			$_wp_current_template_content = $tpl->content;
		}
		return $template;
	}

	/** Block template post type a rule key refers to. */
	private static function type_of( $part ) {
		return 0 === strpos( (string) $part, self::TEMPLATE_KEY ) ? 'wp_template' : 'wp_template_part';
	}

	public function swap( $parsed_block ) {
		if ( ( $parsed_block['blockName'] ?? '' ) !== 'core/template-part' || empty( $parsed_block['attrs']['slug'] ) ) {
			return $parsed_block;
		}
		$country = CountryContext::current();
		$theme   = $parsed_block['attrs']['theme'] ?? get_stylesheet();
		$id    = $theme . '//' . $parsed_block['attrs']['slug'];

		$use = self::resolve( $id, $country, Context::current() );
		if ( null !== $use && self::part_exists( $use ) ) {
			$parsed_block['attrs']['slug'] = substr( $use, strpos( $use, '//' ) + 2 );
		}
		return $parsed_block;
	}

	/**
	 * Template part to use instead of $part for this visitor, or null.
	 * A rule for the country and language beats a country-only rule.
	 */
	public static function resolve( $part, $country, $lang ) {
		// Specificity: country + language (3) > country only (2) > language only (1).
		$best       = null;
		$best_score = 0;
		foreach ( self::for_part( $part ) as $rule ) {
			if ( '' !== $rule['country'] && $rule['country'] !== $country ) {
				continue;
			}
			if ( '' !== $rule['lang'] && $rule['lang'] !== $lang ) {
				continue;
			}
			$score = ( '' !== $rule['country'] ? 2 : 0 ) + ( '' !== $rule['lang'] ? 1 : 0 );
			if ( $score > $best_score ) {
				$best       = $rule['use'];
				$best_score = $score;
			}
		}
		return $best;
	}

	/**
	 * Create a separate template part for one language (and optional country)
	 * and show it there instead of $part. It is an ordinary template part, so it
	 * opens in the Site Editor and can be translated like any other.
	 *
	 * @param string $part    Template part id, `theme//slug`.
	 * @param string $start   `copy` (the original's blocks) or `blank`.
	 * @return array{country:string,lang:string,use:string}|\WP_Error
	 */
	public static function create_custom( $part, $lang, $country, $start ) {
		$lang    = strtolower( (string) $lang );
		$country = CountryContext::normalize( $country );
		if ( '' === $lang || ! Context::is_active( $lang ) || Context::default_code() === $lang ) {
			return new \WP_Error( 'gtrans_invalid_lang', __( 'Pick an active, non-default language.', 'gemtranslate' ), [ 'status' => 422 ] );
		}
		$type    = self::type_of( $part );
		$is_page = 'wp_template' === $type;
		$source  = $is_page ? substr( $part, strlen( self::TEMPLATE_KEY ) ) : $part;
		$tpl     = function_exists( 'get_block_template' ) ? get_block_template( $source, $type ) : null;
		if ( ! $tpl ) {
			return new \WP_Error( 'gtrans_not_found', __( 'Template not found.', 'gemtranslate' ), [ 'status' => 404 ] );
		}

		$suffix = $lang . ( '' !== $country ? '-' . strtolower( $country ) : '' );
		// A copied page template must belong to the active theme to be found, and
		// its slug must not look like one core would pick by itself.
		$theme    = $is_page ? get_stylesheet() : substr( $part, 0, strpos( $part, '//' ) );
		$slug     = sanitize_title( $is_page ? 'gtrans-' . $suffix . '-' . $tpl->slug : $tpl->slug . '-' . $suffix );
		$new_id   = $theme . '//' . $slug;
		$existing = self::part_exists( $new_id, $type );

		if ( ! $existing ) {
			$label   = strtoupper( $lang ) . ( '' !== $country ? ' · ' . $country : '' );
			$post_id = wp_insert_post(
				[
					'post_type'    => $type,
					'post_status'  => 'publish',
					'post_name'    => $slug,
					'post_title'   => sprintf( '%s (%s)', '' !== (string) $tpl->title ? $tpl->title : $tpl->slug, $label ),
					'post_content' => 'blank' === $start ? '' : (string) $tpl->content,
				],
				true
			);
			if ( is_wp_error( $post_id ) ) {
				return $post_id;
			}
			wp_set_object_terms( $post_id, $theme, 'wp_theme' );
			if ( ! empty( $tpl->area ) ) {
				wp_set_object_terms( $post_id, (string) $tpl->area, 'wp_template_part_area' );
			}
			self::$exists = [];
		}

		$rules   = array_values(
			array_filter(
				self::for_part( $part ),
				static function ( $r ) use ( $lang, $country ) {
					return ! ( $r['lang'] === $lang && $r['country'] === $country );
				}
			)
		);
		$rules[] = [ 'country' => $country, 'lang' => $lang, 'use' => $new_id ];
		self::save( $part, $rules );
		return [ 'country' => $country, 'lang' => $lang, 'use' => $new_id ];
	}

	/** Stop showing a custom layout for a language/country. The template part itself is kept. */
	public static function remove_custom( $part, $lang, $country ) {
		$lang    = strtolower( (string) $lang );
		$country = CountryContext::normalize( $country );
		$rules   = array_values(
			array_filter(
				self::for_part( $part ),
				static function ( $r ) use ( $lang, $country ) {
					return ! ( $r['lang'] === $lang && $r['country'] === $country );
				}
			)
		);
		return self::save( $part, $rules );
	}

	/**
	 * @return array<int,array{country:string,lang:string,use:string}>
	 */
	public static function for_part( $part ) {
		$all = self::all();
		return $all[ $part ] ?? [];
	}

	/** @return array<string,array<int,array{country:string,lang:string,use:string}>> */
	public static function all() {
		$raw = get_option( self::OPTION, [] );
		return is_array( $raw ) ? $raw : [];
	}

	/**
	 * Replace the rules of one template part. Invalid rules are dropped.
	 *
	 * @param array<int,array<string,string>> $rules
	 * @return array<int,array{country:string,lang:string,use:string}> The rules as stored.
	 */
	public static function save( $part, array $rules ) {
		$clean = [];
		$seen  = [];
		foreach ( $rules as $rule ) {
			$country = CountryContext::normalize( $rule['country'] ?? '' );
			$lang    = strtolower( (string) ( $rule['lang'] ?? '' ) );
			$use     = (string) ( $rule['use'] ?? '' );
			if ( $use === $part || ! self::part_exists( $use, self::type_of( $part ) ) ) {
				continue;
			}
			// A rule needs a country, a language, or both.
			if ( '' === $country && '' === $lang ) {
				continue;
			}
			if ( '' !== $lang && ! Context::is_active( $lang ) ) {
				continue;
			}
			$key = $country . '|' . $lang;
			if ( isset( $seen[ $key ] ) ) {
				continue;
			}
			$seen[ $key ] = true;
			$clean[]      = [ 'country' => $country, 'lang' => $lang, 'use' => $use ];
		}

		$all = self::all();
		if ( $clean ) {
			$all[ $part ] = $clean;
		} else {
			unset( $all[ $part ] );
		}
		update_option( self::OPTION, $all );
		// Every page shows the footer: purge the whole page cache.
		do_action( 'gtrans_translation_saved', 0 );
		return $clean;
	}

	public static function part_exists( $id, $type = 'wp_template_part' ) {
		$id  = (string) $id;
		$key = $type . '|' . $id;
		if ( ! isset( self::$exists[ $key ] ) ) {
			self::$exists[ $key ] = false !== strpos( $id, '//' )
				&& function_exists( 'get_block_template' )
				&& null !== get_block_template( $id, $type );
		}
		return self::$exists[ $key ];
	}
}
