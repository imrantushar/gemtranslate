<?php
namespace GemMultilingual\Translation;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Language\Context;
use GemMultilingual\Translation\EditorContext;

/**
 * Swaps post fields (title, content, excerpt) for the current language via
 * post-fetch filters. Never modifies WP_Query.
 *
 * Two render modes:
 *   - `custom_layout` — returns the stored translated content blob as-is.
 *   - `string_only`   — re-walks the *current* source blocks and applies stored
 *                       string translations on the fly via PostFieldTranslator.
 *                       Layout edits to the source self-heal on the translated
 *                       page because the structure always tracks the source.
 */
class PostTranslator {

	public static function init() {
		$self = new self();
		add_filter( 'the_title', [ $self, 'filter_title' ], 10, 2 );
		add_filter( 'the_content', [ $self, 'filter_content' ], 5 );
		add_filter( 'the_excerpt', [ $self, 'filter_excerpt' ], 5 );
		add_filter( 'get_the_excerpt', [ $self, 'filter_excerpt' ], 5, 2 );
		add_filter( 'single_post_title', [ $self, 'filter_title' ], 10, 2 );

		// Invalidate cache when a translation's source changes.
		add_action( 'save_post', [ $self, 'on_post_saved' ], 10, 3 );
		add_action( 'before_delete_post', [ $self, 'on_post_deleted' ] );
	}

	public function filter_title( $title, $post_id_or_post = null ) {
		if ( Context::is_default() || EditorContext::is_render_target() ) {
			return $title;
		}
		$post_id = $this->resolve_post_id( $post_id_or_post );
		if ( ! $post_id ) {
			return $title;
		}
		$row = TranslationLoader::get_for_post( $post_id );
		if ( ! $row ) {
			return $title;
		}
		if ( TranslationLoader::MODE_STRING_ONLY === ( $row['translation_mode'] ?? '' ) ) {
			return self::safe_inline( PostFieldTranslator::translated_title( $post_id, $title, Context::current() ), $title );
		}
		if ( '' !== (string) $row['title'] ) {
			return self::safe_inline( $row['title'], $title );
		}
		return $title;
	}

	public function filter_content( $content ) {
		if ( Context::is_default() || EditorContext::is_render_target() ) {
			return $content;
		}
		global $post;
		if ( ! $post ) {
			return $content;
		}
		$row = TranslationLoader::get_for_post( $post->ID );
		if ( ! $row ) {
			return $content;
		}
		if ( TranslationLoader::MODE_STRING_ONLY === ( $row['translation_mode'] ?? '' ) ) {
			// Translated values are filtered inside rebuild_content(); the source markup is the author's own and is left alone.
			return PostFieldTranslator::rebuild_content( $post->ID, $content, Context::current() );
		}
		if ( '' !== (string) $row['content'] ) {
			return self::safe_content( $row['content'] );
		}
		return $content;
	}

	public function filter_excerpt( $excerpt, $post = null ) {
		if ( Context::is_default() || EditorContext::is_render_target() ) {
			return $excerpt;
		}
		$post_id = $this->resolve_post_id( $post );
		if ( ! $post_id ) {
			global $post;
			$post_id = $post ? $post->ID : 0;
		}
		if ( ! $post_id ) {
			return $excerpt;
		}
		$row = TranslationLoader::get_for_post( $post_id );
		if ( ! $row ) {
			return $excerpt;
		}
		if ( TranslationLoader::MODE_STRING_ONLY === ( $row['translation_mode'] ?? '' ) ) {
			return self::safe_inline( PostFieldTranslator::translated_excerpt( $post_id, $excerpt, Context::current() ), $excerpt );
		}
		if ( '' !== (string) $row['excerpt'] ) {
			return self::safe_inline( $row['excerpt'], $excerpt );
		}
		return $excerpt;
	}

	/**
	 * Output guard for translated titles and excerpts.
	 *
	 * Core prints `the_title` / `the_excerpt` without escaping and relies on the
	 * markup having been filtered when it was saved. Translations are filtered
	 * on save too ({@see Helper::sanitize_markup()}); this is the second line of
	 * defence for anything that reached the tables another way. Titles and
	 * excerpts never need more than post-level HTML, so `wp_kses_post` loses
	 * nothing legitimate. Plain-text uses of the title (attributes, `<title>`)
	 * are escaped by the caller, as for any title.
	 *
	 * @param mixed  $translated Stored translation.
	 * @param string $fallback   Source value, used when the translation is not a string.
	 * @return string
	 */
	private static function safe_inline( $translated, $fallback ) {
		return is_string( $translated ) ? wp_kses_post( $translated ) : $fallback;
	}

	/**
	 * Output guard for translated body content.
	 *
	 * Translations are rendered from database rows, and a row can reach the
	 * table by routes that skip the save filter (another plugin, an import, old
	 * data, SQL injection). So the markup is filtered again on output, with the
	 * post allowlist plus the embeds a translation may legitimately carry:
	 * `<iframe>` from known video/map hosts. `<script>`, `on*` event attributes
	 * and `javascript:` URLs are never allowed. Scripts belong in the source
	 * post, which a translation does not replace. Block comments and normal
	 * formatting survive.
	 *
	 * @param string $content Translated markup.
	 * @return string
	 */
	public static function safe_content( $content ) {
		/**
		 * Filter whether translated body content is filtered on output.
		 * Return false only for sites that fully trust every writer of the
		 * translation tables.
		 *
		 * @param bool $filter Default true.
		 */
		if ( ! apply_filters( 'gemml_kses_translated_content', true ) ) {
			return $content;
		}

		$allowed           = wp_kses_allowed_html( 'post' );
		$allowed['iframe'] = [
			'src'             => true,
			'width'           => true,
			'height'          => true,
			'title'           => true,
			'allow'           => true,
			'allowfullscreen' => true,
			'frameborder'     => true,
			'loading'         => true,
			'referrerpolicy'  => true,
			'class'           => true,
		];
		$clean = wp_kses( (string) $content, $allowed, [ 'http', 'https', 'mailto', 'tel' ] );

		// Keep an iframe only when it points at an allowed host.
		return (string) preg_replace_callback(
			'#<iframe\b[^>]*>\s*</iframe>|<iframe\b[^>]*/?>#i',
			static function ( $m ) {
				if ( ! preg_match( '#\ssrc=("|\')(.*?)\1#i', $m[0], $src ) ) {
					return '';
				}
				$url  = wp_specialchars_decode( $src[2] );
				$host = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
				$ok   = 'https' === strtolower( (string) wp_parse_url( $url, PHP_URL_SCHEME ) ) && in_array( $host, self::iframe_hosts(), true );
				return $ok ? $m[0] : '';
			},
			$clean
		);
	}

	/**
	 * Filter one stored translation value before it is put into the page.
	 * Plain text (no tag) is returned as is, so entities and symbols are not
	 * rewritten.
	 *
	 * @param mixed $value Stored translation.
	 * @return string
	 */
	public static function safe_value( $value ) {
		$value = (string) $value;
		return false === strpos( $value, '<' ) ? $value : self::safe_content( $value );
	}

	/**
	 * Hosts a translation may embed with an iframe.
	 *
	 * @return string[]
	 */
	private static function iframe_hosts() {
		/**
		 * Filter the hosts allowed for iframes inside translated content.
		 *
		 * @param string[] $hosts Host names.
		 */
		return (array) apply_filters(
			'gemml_translated_iframe_hosts',
			[ 'www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com', 'www.google.com', 'maps.google.com' ]
		);
	}

	public function on_post_saved( $post_id, $post = null, $update = null ) {
		if ( wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
			return;
		}
		TranslationLoader::invalidate_post( $post_id );
		PostFieldTranslator::flush_memo();
	}

	public function on_post_deleted( $post_id ) {
		TranslationLoader::invalidate_post( $post_id );
		PostFieldTranslator::flush_memo();
	}

	private function resolve_post_id( $maybe ) {
		if ( is_numeric( $maybe ) ) {
			return (int) $maybe;
		}
		if ( $maybe instanceof \WP_Post ) {
			return (int) $maybe->ID;
		}
		return 0;
	}
}
