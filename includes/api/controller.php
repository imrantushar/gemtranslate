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

	/**
	 * Guard a Pro-only endpoint. Returns a WP_Error when the feature is
	 * unavailable (gem-multilingual-pro inactive / unlicensed), else null so the
	 * caller proceeds. React hides these surfaces via `window.gemml.features`,
	 * so this is a defense-in-depth backstop for direct API calls.
	 *
	 * @param string $feature Flag key from gemml_feature_flags().
	 * @return \WP_Error|null
	 */
	protected function require_pro( $feature ) {
		if ( gemml_feature( $feature ) ) {
			return null;
		}
		return $this->fail(
			'gemml_pro_required',
			__( 'This is a GemMultilingual Pro feature.', 'gem-multilingual' ),
			402,
			[ 'feature' => $feature, 'upgrade' => true ]
		);
	}
}
