<?php
namespace GemTranslate\Translation;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemTranslate\Helper;
use GemTranslate\Language\Context;

/**
 * Translates the title and description of custom post type archives. Both come
 * from the post type registration, not from a post or term, so they are kept in
 * one option: [ post_type => [ language => [ title, description ] ] ].
 *
 * Archive slugs are not translated: the URL only gains the language prefix.
 */
class ArchiveTranslator {

	const OPTION = 'gtrans_archive_translations';

	public static function init() {
		$self = new self();
		// Late: other plugins (Academy, for one) replace the archive title at their
		// own priority, and a saved translation has to win over that.
		add_filter( 'post_type_archive_title', [ $self, 'filter_title' ], 100, 2 );
		add_filter( 'get_the_post_type_description', [ $self, 'filter_description' ], 100, 2 );
	}

	public function filter_title( $title, $post_type = '' ) {
		return self::translated( (string) $post_type, 'title', $title );
	}

	public function filter_description( $description, $post_type_obj = null ) {
		return self::translated( (string) ( $post_type_obj->name ?? '' ), 'description', $description );
	}

	private static function translated( $post_type, $field, $source ) {
		if ( Context::is_default() ) {
			return $source;
		}
		$value = (string) ( self::all()[ $post_type ][ Context::current() ][ $field ] ?? '' );
		return '' !== $value ? $value : $source;
	}

	/**
	 * Post types that have an archive page of their own.
	 *
	 * @return array<string,\WP_Post_Type>
	 */
	public static function post_types() {
		return array_filter(
			get_post_types( [ 'public' => true ], 'objects' ),
			static function ( $type ) {
				return (bool) $type->has_archive;
			}
		);
	}

	/**
	 * Post type archives a block template renders: `archive-{post_type}` serves
	 * that type, `archive` every type without a template of its own.
	 *
	 * @param string   $slug  Template slug.
	 * @param string[] $slugs Slugs of all the site's templates.
	 * @return string[]
	 */
	public static function for_template( $slug, array $slugs ) {
		$types = array_keys( self::post_types() );
		if ( 'archive' === $slug ) {
			return array_values(
				array_filter(
					$types,
					static function ( $type ) use ( $slugs ) {
						return ! in_array( 'archive-' . $type, $slugs, true );
					}
				)
			);
		}
		return array_values(
			array_filter(
				$types,
				static function ( $type ) use ( $slug ) {
					return 'archive-' . $type === $slug;
				}
			)
		);
	}

	/**
	 * How many heading fields these archives have, and how many are translated
	 * per language. A description only counts when the post type has one.
	 *
	 * @param string[] $post_types
	 * @param string[] $languages
	 * @return array{total:int,done:array<string,int>}
	 */
	public static function progress( array $post_types, array $languages ) {
		$all   = self::all();
		$known = self::post_types();
		$total = 0;
		$done  = array_fill_keys( $languages, 0 );
		foreach ( $post_types as $name ) {
			$fields = '' !== (string) ( $known[ $name ]->description ?? '' ) ? [ 'title', 'description' ] : [ 'title' ];
			$total += count( $fields );
			foreach ( $languages as $code ) {
				foreach ( $fields as $field ) {
					$done[ $code ] += '' !== (string) ( $all[ $name ][ $code ][ $field ] ?? '' ) ? 1 : 0;
				}
			}
		}
		return [ 'total' => $total, 'done' => $done ];
	}

	public static function all() {
		$all = get_option( self::OPTION, [] );
		return is_array( $all ) ? $all : [];
	}

	/**
	 * Store one language of one archive. Empty fields fall back to the source,
	 * so saving both empty removes the translation.
	 */
	public static function save( $post_type, $language_code, array $fields ) {
		$lang  = strtolower( $language_code );
		$entry = [
			'title'       => sanitize_text_field( (string) ( $fields['title'] ?? '' ) ),
			'description' => Helper::sanitize_markup( $fields['description'] ?? '' ),
		];

		$all = self::all();
		if ( '' === $entry['title'] && '' === $entry['description'] ) {
			unset( $all[ $post_type ][ $lang ] );
			if ( empty( $all[ $post_type ] ) ) {
				unset( $all[ $post_type ] );
			}
		} else {
			$all[ $post_type ][ $lang ] = $entry;
		}
		update_option( self::OPTION, $all, false );

		// Page caches hold the old heading.
		do_action( 'gtrans_translation_saved', 0 );
	}
}
