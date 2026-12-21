<?php
namespace GemMultilingual\API;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Admin\LanguageScope;
use GemMultilingual\Language\Context;
use GemMultilingual\Translation\MenuTranslator;

class Menus extends Controller {

	protected $rest_base = 'menus';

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
			'/' . $this->rest_base . '/(?P<id>\d+)/items',
			[
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => [ $this, 'items' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
				'args'                => [
					'page'     => [ 'type' => 'integer', 'default' => 1 ],
					'per_page' => [ 'type' => 'integer', 'default' => 50 ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/items/(?P<item_id>\d+)/translations/(?P<lang>[a-z0-9\-]{2,10})',
			[
				'methods'             => 'PUT',
				'callback'            => [ $this, 'save_item' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);
	}

	/**
	 * Can the current user see the page, post or term a menu item points to?
	 *
	 * A menu item that links to a draft or private page would otherwise reveal
	 * that page's title and URL to every translator. Items that do not point at
	 * a post (custom links, terms, post-type archives) are site navigation and
	 * stay available.
	 *
	 * @param int $item_id Menu item (nav_menu_item) ID.
	 * @return bool
	 */
	private static function user_can_see_item_target( $item_id ) {
		if ( 'post_type' !== get_post_meta( $item_id, '_menu_item_type', true ) ) {
			return true;
		}
		$object_id = (int) get_post_meta( $item_id, '_menu_item_object_id', true );
		$target    = $object_id ? get_post( $object_id ) : null;
		if ( ! $target ) {
			return true;
		}
		return current_user_can( 'read_post', $target->ID ) && ( '' === (string) $target->post_password || current_user_can( 'edit_post', $target->ID ) );
	}

	public function index( $request ) {
		$menus = wp_get_nav_menus();
		$rows  = [];
		foreach ( $menus as $menu ) {
			$rows[] = [
				'id'    => (int) $menu->term_id,
				'name'  => $menu->name,
				'slug'  => $menu->slug,
				'count' => (int) $menu->count,
			];
		}
		return $this->ok( $rows, [ 'count' => count( $rows ) ] );
	}

	public function items( $request ) {
		$menu_id = (int) $request['id'];
		$items   = wp_get_nav_menu_items( $menu_id );
		if ( false === $items ) {
			return $this->fail( 'gemml_not_found', __( 'Menu not found.', 'gem-multilingual' ), 404 );
		}

		// Filter before paging so totals and pages never count hidden items.
		$items = array_values(
			array_filter(
				$items,
				static function ( $item ) {
					return self::user_can_see_item_target( (int) $item->ID );
				}
			)
		);

		$default     = Context::default_code();
		$rows        = [];
		$per_page    = max( 1, min( 200, (int) $request->get_param( 'per_page' ) ) );
		$total       = count( $items );
		$total_pages = max( 1, (int) ceil( $total / $per_page ) );
		$page        = min( max( 1, (int) $request->get_param( 'page' ) ), $total_pages );
		$items       = array_slice( $items, ( $page - 1 ) * $per_page, $per_page );
		foreach ( $items as $item ) {
			$translations = MenuTranslator::all_for_item( $item->ID );
			$by_lang      = [];
			foreach ( $translations as $row ) {
				if ( LanguageScope::can_translate( $row['language_code'] ) ) {
					$by_lang[ $row['language_code'] ] = $row;
				}
			}
			$rows[] = [
				'id'           => (int) $item->ID,
				'title'        => $item->title,
				'url'          => $item->url,
				'parent'       => (int) $item->menu_item_parent,
				'translations' => $by_lang,
			];
		}
		return $this->ok(
			$rows,
			[
				'default_lang' => $default,
				'total'        => $total,
				'total_pages'  => $total_pages,
				'page'         => $page,
				'per_page'     => $per_page,
			]
		);
	}

	public function save_item( $request ) {
		$item_id = (int) $request['item_id'];
		$lang    = strtolower( $request['lang'] );
		if ( ! Context::is_active( $lang ) ) {
			return $this->fail( 'gemml_invalid_lang', __( 'Language is not active.', 'gem-multilingual' ), 422 );
		}
		if ( 'nav_menu_item' !== get_post_type( $item_id ) ) {
			return $this->fail( 'gemml_not_found', __( 'Menu item not found.', 'gem-multilingual' ), 404 );
		}
		if ( ! self::user_can_see_item_target( $item_id ) ) {
			return new \WP_Error(
				'gemml_forbidden_item',
				__( 'You are not allowed to translate this item.', 'gem-multilingual' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}
		$body = $request->get_json_params() ?: $request->get_params();
		$ok   = MenuTranslator::save( $item_id, $lang, $body );
		if ( ! $ok ) {
			return $this->fail( 'gemml_save_failed', __( 'Could not save translation.', 'gem-multilingual' ), 500 );
		}
		return $this->ok( [ 'saved' => true, 'menu_item_id' => $item_id, 'language_code' => $lang ] );
	}
}
