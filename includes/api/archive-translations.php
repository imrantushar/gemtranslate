<?php
namespace GemTranslate\API;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemTranslate\Language\Context;
use GemTranslate\Translation\ArchiveTranslator;

class ArchiveTranslations extends Controller {

	protected $rest_base = 'archives';

	public static function init() {
		$self = new self();
		add_action( 'rest_api_init', [ $self, 'register_routes' ] );
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base,
			[
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => [ $this, 'index' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/(?P<post_type>[a-z0-9_\-]+)/translations/(?P<lang>[a-z0-9\-]{2,10})',
			[
				'methods'             => 'PUT',
				'callback'            => [ $this, 'save' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);
	}

	public function index() {
		$all  = ArchiveTranslator::all();
		$rows = [];
		foreach ( ArchiveTranslator::post_types() as $name => $type ) {
			$rows[] = [
				'post_type'    => $name,
				// What visitors see today, not just the registered label.
				'title'        => (string) apply_filters( 'post_type_archive_title', $type->labels->name, $name ),
				'description'  => (string) $type->description,
				'url'          => (string) get_post_type_archive_link( $name ),
				'translations' => (object) ( $all[ $name ] ?? [] ),
			];
		}
		return $this->ok( $rows );
	}

	public function save( $request ) {
		$post_type = (string) $request['post_type'];
		$lang      = strtolower( $request['lang'] );
		if ( ! isset( ArchiveTranslator::post_types()[ $post_type ] ) ) {
			return $this->fail( 'gtrans_bad_post_type', __( 'This post type has no archive.', 'gemtranslate' ), 404 );
		}
		if ( ! Context::is_active( $lang ) || $lang === Context::default_code() ) {
			return $this->fail( 'gtrans_invalid_lang', __( 'Language is not active.', 'gemtranslate' ), 422 );
		}
		ArchiveTranslator::save( $post_type, $lang, $request->get_json_params() ?: $request->get_body_params() );
		return $this->index();
	}
}
