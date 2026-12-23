<?php
namespace GemMultilingual\API;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Abstract REST controller. All GemMultilingual REST endpoints inherit from this.
 */
abstract class Controller {

	protected $namespace = GEMML_REST_NAMESPACE;
	protected $rest_base = '';

	abstract public function register_routes();

	const CAP_TRANSLATE = 'gemml_translate_content';

	/**
	 * Admin-only permission. Used for managing languages,
	 * credentials, plugin settings — anything where leaking creds or
	 * destabilising the site matters.
	 */
	public function permissions_check( $request ) {
		if ( current_user_can( 'manage_options' ) ) {
			return true;
		}
		return new \WP_Error(
			'gemml_forbidden',
			__( 'You do not have permission to perform this action.', 'gem-multilingual' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}

	/**
	 * Translator permission. Used for translation surfaces (posts, terms,
	 * menus, strings, SEO) so editors with the `gemml_translate_content`
	 * cap can work without being granted full admin rights.
	 */
	public function permissions_translate( $request ) {
		if ( current_user_can( self::CAP_TRANSLATE ) || current_user_can( 'manage_options' ) ) {
			// If the URL carries a `:lang` segment, enforce language scope.
			if ( $request instanceof \WP_REST_Request ) {
				// A JSON body can override the URL value, so check the type too.
				$lang = $request->get_param( 'lang' );
				if ( $lang && ( ! is_string( $lang ) || ! \GemMultilingual\Admin\LanguageScope::can_translate( $lang ) ) ) {
					return new \WP_Error(
						'gemml_lang_scope',
						__( 'You are not assigned to translate this language.', 'gem-multilingual' ),
						[ 'status' => rest_authorization_required_code() ]
					);
				}
			}
			return true;
		}
		return new \WP_Error(
			'gemml_forbidden',
			__( 'You do not have permission to translate content.', 'gem-multilingual' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}

	/**
	 * Translator permission plus a per-post check for routes that address a
	 * post (`/posts/{id}/...` or a `post_id` parameter). The translator capability alone must not open
	 * every post on the site: drafts, private and password-protected content
	 * stays limited to people who can edit it.
	 */
	public function permissions_translate_post( $request ) {
		$allowed = $this->permissions_translate( $request );
		if ( true !== $allowed ) {
			return $allowed;
		}
		$post_id = (int) ( $request->get_param( 'id' ) ?: $request->get_param( 'post_id' ) );
		if ( $post_id <= 0 ) {
			return true; // Collection routes; each callback filters its own list.
		}

		$post = get_post( $post_id );
		if ( $post ) {
			$is_write = 'GET' !== $request->get_method();
			$allowed  = self::is_translatable_post( $post, $is_write ) && self::user_can_translate_post( $post );
		} else {
			// Academy LMS keeps HP lessons in its own table, not in wp_posts.
			$lesson = self::get_academy_hp_lesson_as_post( $post_id );
			if ( ! $lesson ) {
				return $this->fail( 'gemml_not_found', __( 'Post not found.', 'gem-multilingual' ), 404 );
			}
			$allowed = self::user_can_translate_lesson( $lesson );
		}

		if ( ! $allowed ) {
			return new \WP_Error(
				'gemml_forbidden_post',
				__( 'You are not allowed to translate this item.', 'gem-multilingual' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}
		return true;
	}

	/**
	 * Translator permission plus a check of the addressed term.
	 */
	public function permissions_translate_term( $request ) {
		$allowed = $this->permissions_translate( $request );
		if ( true !== $allowed ) {
			return $allowed;
		}
		$term = get_term( (int) $request->get_param( 'id' ) );
		if ( ! $term || is_wp_error( $term ) ) {
			return $this->fail( 'gemml_not_found', __( 'Term not found.', 'gem-multilingual' ), 404 );
		}
		if ( ! self::user_can_translate_term( $term ) ) {
			return new \WP_Error(
				'gemml_forbidden_term',
				__( 'You are not allowed to translate this item.', 'gem-multilingual' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}
		return true;
	}

	/**
	 * Who may read or translate a term: anyone who can edit it, or a translator
	 * for terms of a public taxonomy.
	 *
	 * @param \WP_Term $term
	 * @return bool
	 */
	public static function user_can_translate_term( $term ) {
		if ( current_user_can( 'edit_term', $term->term_id ) ) {
			return true;
		}
		$taxonomy = get_taxonomy( $term->taxonomy );
		return (bool) apply_filters( 'gemml_user_can_translate_term', $taxonomy && $taxonomy->public, $term );
	}

	/**
	 * Revisions are never translation targets. Shadow posts hold a translation
	 * already, so they may be read (block editor sidebar) but not written to.
	 */
	private static function is_translatable_post( $post, $is_write ) {
		if ( 'revision' === $post->post_type ) {
			return false;
		}
		return ! ( $is_write && get_post_meta( $post->ID, \GemMultilingual\Translation\ShadowPostSync::META_SOURCE, true ) );
	}

	/**
	 * Academy HP lessons: instructors manage any lesson (as in Academy's own
	 * API), authors their own, translators only published ones.
	 */
	public static function user_can_translate_lesson( $lesson ) {
		if ( current_user_can( 'manage_options' ) || current_user_can( 'manage_academy_instructor' ) ) {
			return true;
		}
		if ( get_current_user_id() && (int) $lesson->post_author === get_current_user_id() ) {
			return true;
		}
		return (bool) apply_filters( 'gemml_user_can_translate_lesson', 'publish' === $lesson->post_status, $lesson );
	}

	protected static function is_academy_hp_mode() {
		return defined( 'ACADEMY_PLUGIN_SLUG' )
			&& (bool) ( $GLOBALS['academy_settings']->academy_is_hp_lesson_active ?? true );
	}

	/**
	 * A WP_Post-like object for an Academy HP lesson row, so the translation
	 * endpoints can work with lesson IDs.
	 *
	 * @param int $id Lesson ID.
	 * @return \stdClass|null
	 */
	protected static function get_academy_hp_lesson_as_post( $id ) {
		if ( ! self::is_academy_hp_mode() ) {
			return null;
		}
		global $wpdb;
		$row = $wpdb->get_row(
			$wpdb->prepare( 'SELECT * FROM %i WHERE ID = %d', $wpdb->prefix . 'academy_lessons', (int) $id ),
			ARRAY_A
		);
		if ( ! $row ) {
			return null;
		}
		return (object) [
			'ID'                => (int) $row['ID'],
			'post_author'       => (int) ( $row['lesson_author'] ?? 0 ),
			'post_title'        => $row['lesson_title'],
			'post_name'         => $row['lesson_name'],
			'post_status'       => $row['lesson_status'],
			'post_type'         => 'academy_lessons',
			'post_content'      => $row['lesson_content'] ?? '',
			'post_excerpt'      => $row['lesson_excerpt'] ?? '',
			'post_modified_gmt' => $row['lesson_modified_gmt'],
		];
	}

	/**
	 * Who may read or translate a given post: anyone who can edit it, or a
	 * translator for published, unprotected content of a public post type.
	 *
	 * @param \WP_Post $post
	 * @return bool
	 */
	public static function user_can_translate_post( $post ) {
		if ( current_user_can( 'edit_post', $post->ID ) ) {
			return true;
		}
		// Shadow posts are internal storage, never a translation target.
		if ( get_post_meta( $post->ID, \GemMultilingual\Translation\ShadowPostSync::META_SOURCE, true ) ) {
			return false;
		}
		$type    = get_post_type_object( $post->post_type );
		$allowed = $type && $type->public && 'publish' === $post->post_status && '' === (string) $post->post_password;
		return (bool) apply_filters( 'gemml_user_can_translate_post', $allowed, $post );
	}

	/**
	 * Domain under which post-derived strings (titles, excerpts, Gutenberg
	 * blocks, Elementor widgets, classic body text) are stored. Their context is
	 * `post:{group_id}`, which is the link back to the originating post.
	 */
	const POST_STRING_DOMAIN = 'gemml:post';

	/**
	 * Posts that share a translation group. A group normally belongs to one
	 * post; a duplicated post can copy the `_gemml_group_id` meta, so this
	 * returns every owner and callers must be allowed to translate all of them.
	 *
	 * @param int $group_id
	 * @return int[]
	 */
	protected static function post_ids_for_group( $group_id ) {
		global $wpdb;
		$ids = $wpdb->get_col(
			$wpdb->prepare(
				'SELECT post_id FROM %i WHERE meta_key = %s AND meta_value = %s',
				$wpdb->postmeta,
				'_gemml_group_id',
				(string) (int) $group_id
			)
		);
		return array_map( 'intval', $ids ?: [] );
	}

	/**
	 * Is the user allowed to translate every post that owns this group?
	 * A group with no remaining owner (source deleted) is administrators-only.
	 *
	 * @param int  $group_id
	 * @param bool $is_write
	 * @return bool
	 */
	protected static function user_can_translate_group( $group_id, $is_write ) {
		$post_ids = self::post_ids_for_group( $group_id );
		if ( ! $post_ids ) {
			return current_user_can( 'manage_options' );
		}
		_prime_post_caches( $post_ids, false, false );
		foreach ( $post_ids as $post_id ) {
			$post = get_post( $post_id );
			if ( $post ) {
				if ( ! self::is_translatable_post( $post, $is_write ) || ! self::user_can_translate_post( $post ) ) {
					return false;
				}
				continue;
			}
			// Academy HP lessons live outside wp_posts but keep their group meta here.
			$lesson = self::get_academy_hp_lesson_as_post( $post_id );
			if ( ! $lesson || ! self::user_can_translate_lesson( $lesson ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Object-level check for one registered string.
	 *
	 * Strings that come from a post carry the post's translation group in their
	 * context, so they are only available to users who may translate that post.
	 * Strings from plugin/theme code, menus and site layout are not tied to a
	 * single object and stay open to translators.
	 *
	 * @param int  $string_id
	 * @param bool $is_write
	 * @return bool
	 */
	public static function user_can_access_string( $string_id, $is_write = true ) {
		$string = \GemMultilingual\Translation\StringTranslator::get( $string_id );
		if ( ! $string ) {
			return false;
		}
		if ( self::POST_STRING_DOMAIN !== $string['domain'] ) {
			return true;
		}
		if ( ! preg_match( '/^post:(\d+)$/', (string) $string['context'], $m ) ) {
			return current_user_can( 'manage_options' );
		}
		return self::user_can_translate_group( (int) $m[1], $is_write );
	}

	/**
	 * Contexts (`post:{group_id}`) of post-derived strings the user may read, or
	 * null when nothing needs hiding (administrators).
	 *
	 * @return string[]|null
	 */
	protected static function readable_post_string_contexts() {
		if ( current_user_can( 'manage_options' ) ) {
			return null;
		}
		global $wpdb;
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				'SELECT post_id, meta_value FROM %i WHERE meta_key = %s',
				$wpdb->postmeta,
				'_gemml_group_id'
			),
			ARRAY_A
		) ?: [];

		$by_group = [];
		foreach ( $rows as $row ) {
			$by_group[ (int) $row['meta_value'] ][] = (int) $row['post_id'];
		}
		_prime_post_caches( array_map( 'intval', wp_list_pluck( $rows, 'post_id' ) ), false, false );

		$contexts = [];
		foreach ( array_keys( $by_group ) as $group_id ) {
			if ( self::user_can_translate_group( $group_id, false ) ) {
				$contexts[] = \GemMultilingual\Translation\TranslationLoader::string_context_for_group( $group_id );
			}
		}
		return $contexts;
	}

	/**
	 * Standard success response envelope.
	 *
	 * @param mixed $data
	 * @param array $meta
	 * @param int   $status
	 * @return \WP_REST_Response
	 */
	protected function ok( $data, $meta = [], $status = 200 ) {
		return new \WP_REST_Response(
			[
				'data'   => $data,
				'meta'   => $meta,
				'errors' => [],
			],
			$status
		);
	}

	protected function fail( $code, $message, $status = 400, $data = [] ) {
		return new \WP_Error( $code, $message, array_merge( [ 'status' => $status ], $data ) );
	}
}
