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
		// Runs after SDK's add_settings_page (priority 10) so "Get Pro" lands
		// at the bottom, below any License entry Pro re-parented here.
		add_action( 'admin_menu', [ $self, 'register_get_pro' ], 99 );
		// Hooked on admin_init so it fires before any screen is rendered and
		// before the submenu's own page callback would run. current_screen is
		// too late on some submenus whose hook_suffix depends on the parent
		// menu title, so we match on the `page` query value instead.
		add_action( 'admin_init', [ $self, 'maybe_redirect_to_pro' ] );
		add_action( 'admin_enqueue_scripts', [ $self, 'enqueue_get_pro_css' ] );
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

	/**
	 * "Get Pro" sidebar entry, free-only. Clicking it hits a screen whose
	 * callback redirects to the store page with UTM (same pattern StoreEngine uses).
	 */
	public function register_get_pro() {
		if ( defined( 'GEMML_PRO_VERSION' ) ) {
			return;
		}

		add_submenu_page(
			self::PAGE_SLUG,
			__( 'Get Pro', 'gem-multilingual' ),
			'<span class="dashicons dashicons-awards" style="color:#f0b849"></span> ' . __( 'Get Pro', 'gem-multilingual' ),
			'manage_options',
			'gem-multilingual-get-pro',
			'__return_null'
		);
	}

	/** The sidebar entry is on every admin screen, so its CSS is too. */
	public function enqueue_get_pro_css() {
		if ( defined( 'GEMML_PRO_VERSION' ) ) {
			return;
		}
		wp_register_style( 'gem-multilingual-get-pro', false, [], GEMML_VERSION );
		wp_enqueue_style( 'gem-multilingual-get-pro' );
		wp_add_inline_style(
			'gem-multilingual-get-pro',
			'a[href*="page=gem-multilingual-get-pro"]{background:#FFA500!important;color:#000!important;font-weight:600;box-shadow:none!important;}'
			. 'a[href*="page=gem-multilingual-get-pro"] .dashicons{color:#000!important;}'
		);
	}

	public function maybe_redirect_to_pro() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- navigation, no state change.
		$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		if ( 'gem-multilingual-get-pro' !== $page ) {
			return;
		}
		$url = add_query_arg(
			[
				'utm_source'   => 'gem-multilingual-plugin',
				'utm_medium'   => 'admin-dashboard',
				'utm_campaign' => 'upgrade-to-pro',
				'utm_content'  => 'get-pro-button',
				'utm_term'     => 'free-user',
				'locale'       => get_locale(),
			],
			'https://store.kodezen.com/product/gemtranslate-pro'
		);
		// External host — wp_safe_redirect would block it. Use wp_redirect
		// with the allow-list filter StoreEngine uses, then exit.
		wp_redirect( $url ); // phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect
		exit;
	}

	public function render_page() {
		echo '<div id="gem-multilingual-admin-root" class="gem-multilingual-admin-root">';
		echo '<noscript>' . esc_html__( 'GemMultilingual requires JavaScript to manage translations.', 'gem-multilingual' ) . '</noscript>';
		echo '</div>';
	}
}
