<?php
namespace GemMultilingual\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class AdminMenu {

	const PAGE_SLUG = 'gem-multilingual';

	public static function init() {
		$self = new self();
		add_action( 'admin_menu', [ $self, 'register_menu' ], 10 );
	}

	public function register_menu() {
		add_menu_page(
			__( 'GemMultilingual', 'gem-multilingual' ),
			__( 'GemMultilingual', 'gem-multilingual' ),
			'gemml_translate_content',
			self::PAGE_SLUG,
			[ $this, 'render_page' ],
			'dashicons-translation',
			58
		);

		$this->register_submenus();
	}

	/**
	 * Mirror the in-app header menu in the wp-admin sidebar. The React app
	 * routes on the URL hash, so each entry links to `admin.php?page=gem-multilingual#/route`
	 * (WordPress passes a full URL slug straight through as the link).
	 */
	private function register_submenus() {
		$page = self::PAGE_SLUG;

		if ( ! current_user_can( 'manage_options' ) ) {
			// Translators only have the assignments screen.
			add_submenu_page(
				$page,
				__( 'My assignments', 'gem-multilingual' ),
				__( 'My assignments', 'gem-multilingual' ),
				'gemml_translate_content',
				$page,
				[ $this, 'render_page' ]
			);
			return;
		}

		$items = [
			[ '',              __( 'Dashboard', 'gem-multilingual' ) ],
			[ '/languages',    __( 'Languages', 'gem-multilingual' ) ],
			[ '/posts',        __( 'Posts & Pages', 'gem-multilingual' ) ],
			[ '/terms',        __( 'Taxonomies', 'gem-multilingual' ) ],
			[ '/strings',      __( 'Strings', 'gem-multilingual' ) ],
			[ '/menus',        __( 'Menus', 'gem-multilingual' ) ],
			[ '/patterns',     __( 'Patterns', 'gem-multilingual' ) ],
			[ '/translators',  __( 'Translators', 'gem-multilingual' ) ],
			[ '/tools',        __( 'Tools', 'gem-multilingual' ) ],
			[ '/settings',     __( 'Settings', 'gem-multilingual' ) ],
		];

		// Flat sidebar: only the top-level entries. The in-app header handles
		// all sub-navigation (post types, taxonomies, pattern types, settings
		// tabs, tools sub-screens) so the wp-admin sidebar stays uncluttered.
		foreach ( $items as $item ) {
			list( $route, $label ) = $item;
			// The first entry reuses the parent slug so WordPress renames it from "GemMultilingual".
			$slug = '' === $route
				? $page
				: admin_url( 'admin.php?page=' . $page ) . '#' . $route;

			add_submenu_page( $page, $label, $label, 'manage_options', $slug, '' === $route ? [ $this, 'render_page' ] : '' );
		}
	}

	public function render_page() {
		echo '<div id="gem-multilingual-admin-root" class="gem-multilingual-admin-root">';
		echo '<noscript>' . esc_html__( 'GemMultilingual requires JavaScript to manage translations.', 'gem-multilingual' ) . '</noscript>';
		echo '</div>';
	}
}
