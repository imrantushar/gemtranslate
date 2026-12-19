<?php
namespace GemMultilingual;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Assets {

	public static function init() {
		$self = new self();
		add_action( 'admin_enqueue_scripts', [ $self, 'enqueue_admin' ] );
		add_action( 'enqueue_block_editor_assets', [ $self, 'enqueue_block_editor' ] );
	}

	/**
	 * Load the GemMultilingual Gutenberg sidebar plugin on the post editor.
	 */
	public function enqueue_block_editor() {
		$build_dir  = GEMML_ASSETS_DIR_PATH . 'build/';
		$asset_file = $build_dir . 'editor.' . GEMML_VERSION . '.asset.php';
		$bundle_js  = $build_dir . 'editor.' . GEMML_VERSION . '.js';
		$bundle_css = $build_dir . 'editor.css';

		if ( ! file_exists( $bundle_js ) ) {
			return;
		}
		$asset = file_exists( $asset_file ) ? include $asset_file : [];
		$deps  = $asset['dependencies'] ?? [ 'wp-plugins', 'wp-edit-post', 'wp-element', 'wp-components', 'wp-i18n' ];
		$ver   = $asset['version'] ?? GEMML_VERSION;

		wp_enqueue_script(
			'gem-multilingual-editor',
			GEMML_ASSETS_URI . 'build/editor.' . GEMML_VERSION . '.js',
			$deps,
			$ver,
			true
		);
		wp_localize_script(
			'gem-multilingual-editor',
			'gemml',
			[
				'root'      => esc_url_raw( rest_url( GEMML_REST_NAMESPACE . '/' ) ),
				'nonce'     => wp_create_nonce( 'wp_rest' ),
				'adminUrl'  => admin_url(),
				'version'   => GEMML_VERSION,
				'features'  => gemml_feature_flags(),
			]
		);
		wp_set_script_translations( 'gem-multilingual-editor', 'gem-multilingual', GEMML_ROOT_DIR_PATH . 'languages' );

		if ( file_exists( $bundle_css ) ) {
			wp_enqueue_style(
				'gem-multilingual-editor',
				GEMML_ASSETS_URI . 'build/editor.css',
				[],
				filemtime( $bundle_css ) ?: $ver
			);
		}
	}

	/**
	 * Enqueue the React admin bundle on GemMultilingual admin pages only.
	 */
	public function enqueue_admin( $hook ) {
		if ( strpos( (string) $hook, 'gem-multilingual' ) === false ) {
			return;
		}

		// The media library picker used to choose a per-language replacement image.
		wp_enqueue_media();

		// Full-bleed app shell like GemCRM's: suppress WP's own admin notices
		// (plugin review nudges, "just reset your DB" banners, …) on our screen
		// instead of letting them stack above the React app.
		remove_all_actions( 'admin_notices' );
		remove_all_actions( 'all_admin_notices' );
		remove_all_actions( 'user_admin_notices' );
		remove_all_actions( 'network_admin_notices' );

		$build_dir  = GEMML_ASSETS_DIR_PATH . 'build/';
		$asset_file = $build_dir . 'backend.' . GEMML_VERSION . '.asset.php';
		$bundle_js  = $build_dir . 'backend.' . GEMML_VERSION . '.js';
		$bundle_css = $build_dir . 'backend.css';

		if ( ! file_exists( $bundle_js ) ) {
			add_action( 'admin_notices', [ $this, 'render_build_notice' ] );
			return;
		}

		$asset = file_exists( $asset_file ) ? include $asset_file : [];
		$deps  = $asset['dependencies'] ?? [ 'wp-element' ];
		$ver   = $asset['version'] ?? GEMML_VERSION;

		wp_enqueue_script(
			'gem-multilingual-backend',
			GEMML_ASSETS_URI . 'build/backend.' . GEMML_VERSION . '.js',
			$deps,
			$ver,
			true
		);

		wp_localize_script(
			'gem-multilingual-backend',
			'gemml',
			[
				'root'         => esc_url_raw( rest_url( GEMML_REST_NAMESPACE . '/' ) ),
				'nonce'        => wp_create_nonce( 'wp_rest' ),
				'adminUrl'     => admin_url(),
				'pluginUrl'    => GEMML_PLUGIN_ROOT_URI,
				'version'      => GEMML_VERSION,
				'isClassic'    => \GemMultilingual\Translation\ClassicLayout::is_classic(),
				'currentUser'  => [
					'id'         => get_current_user_id(),
					'language'   => (string) get_user_meta( get_current_user_id(), 'gemml_preferred_language', true ),
					'canManage'  => current_user_can( 'manage_options' ),
				],
				'features'     => gemml_feature_flags(),
			]
		);

		// Load translations for the React UI from /languages/. Generates the
		// `-{locale}-{handle}.json` lookup automatically.
		wp_set_script_translations(
			'gem-multilingual-backend',
			'gem-multilingual',
			GEMML_ROOT_DIR_PATH . 'languages'
		);

		if ( file_exists( $bundle_css ) ) {
			$css_handle = is_rtl() && file_exists( $build_dir . 'backend-rtl.css' ) ? 'backend-rtl.css' : 'backend.css';
			wp_enqueue_style(
				'gem-multilingual-backend',
				GEMML_ASSETS_URI . 'build/' . $css_handle,
				[],
				$ver
			);
		}
	}

	public function render_build_notice() {
		printf(
			'<div class="notice notice-warning"><p><strong>GemMultilingual:</strong> %s</p></div>',
			sprintf(
				/* translators: 1: shell command, 2: folder path. */
				esc_html__( 'Admin bundle missing. Run %1$s in %2$s to build the React UI.', 'gem-multilingual' ),
				'<code>npm install &amp;&amp; npm run build</code>',
				'<code>wp-content/plugins/gem-multilingual/</code>'
			)
		);
	}
}
