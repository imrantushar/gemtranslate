<?php
/*
 * Plugin Name:		GemMultilingual
 * Plugin URI:		https://github.com/imrantushar/gemtranslate
 * Description:		AI-first multilingual platform for WordPress. Fast, modern, and developer-friendly.
 * Version:			1.0.1
 * Author:			kodezen LLC
 * Author URI:		https://kodezen.com
 * License:			GPL-3.0+
 * License URI:		http://www.gnu.org/licenses/gpl-3.0.txt
 * Text Domain:		gem-multilingual
 * Domain Path:		/languages/
 * Requires PHP:	7.4
 * Requires at least: 6.2
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class GemMultilingual {

	private function __construct() {
		$this->define_constants();
		$this->set_global_settings();
		$this->load_dependency();
		register_activation_hook( __FILE__, [ $this, 'activate' ] );
		register_deactivation_hook( __FILE__, [ $this, 'deactivate' ] );
		add_action( 'plugins_loaded', [ $this, 'on_plugins_loaded' ] );
		add_action( 'gemml_loaded', [ $this, 'init_plugin' ] );
	}

	public static function init() {
		static $instance = false;

		if ( ! $instance ) {
			$instance = new self();
		}

		return $instance;
	}

	public function define_constants() {
		define( 'GEMML_VERSION', '1.0.1' );
		define( 'GEMML_DB_VERSION', '1.4' );
		define( 'GEMML_SETTINGS_NAME', 'gemml_settings' );
		define( 'GEMML_PLUGIN_FILE', __FILE__ );
		define( 'GEMML_PLUGIN_BASENAME', plugin_basename( __FILE__ ) );
		define( 'GEMML_PLUGIN_SLUG', 'gem-multilingual' );
		define( 'GEMML_REST_NAMESPACE', 'gemml/v1' );
		define( 'GEMML_DB_PREFIX', 'gemml_' );
		define( 'GEMML_PLUGIN_ROOT_URI', plugins_url( '/', __FILE__ ) );
		define( 'GEMML_ROOT_DIR_PATH', plugin_dir_path( __FILE__ ) );
		define( 'GEMML_INCLUDES_DIR_PATH', GEMML_ROOT_DIR_PATH . 'includes/' );
		define( 'GEMML_ASSETS_DIR_PATH', GEMML_ROOT_DIR_PATH . 'assets/' );
		define( 'GEMML_TEMPLATES_DIR_PATH', GEMML_ROOT_DIR_PATH . 'templates/' );
		define( 'GEMML_ASSETS_URI', GEMML_PLUGIN_ROOT_URI . 'assets/' );
	}

	public function set_global_settings() {
		$GLOBALS['gemml_settings'] = json_decode( get_option( GEMML_SETTINGS_NAME, '{}' ) );
	}

	public function load_dependency() {
		require_once GEMML_INCLUDES_DIR_PATH . 'autoload.php';
		require_once GEMML_INCLUDES_DIR_PATH . 'functions.php';
		require_once GEMML_INCLUDES_DIR_PATH . 'hooks.php';
	}

	public function on_plugins_loaded() {
		do_action( 'gemml_loaded' );
	}

	public function init_plugin() {
		do_action( 'gemml_before_init' );
		$this->dispatch_hooks();
		do_action( 'gemml_init' );
	}

	public function dispatch_hooks() {
		GemMultilingual\Database::init();
		GemMultilingual\Language::init();
		GemMultilingual\Geo::init();
		GemMultilingual\Routing::init();
		GemMultilingual\Translation::init();
		GemMultilingual\SEO::init();
		GemMultilingual\Cache::init();
		GemMultilingual\Compat::init();
		GemMultilingual\API::init();
		GemMultilingual\Assets::init();
		GemMultilingual\Frontend::init();
		// Admin classes self-guard their hooks (admin_menu, admin_bar_menu, etc.)
		// so init runs unconditionally — keeps the admin bar switcher visible
		// when logged-in users browse the frontend too.
		GemMultilingual\Admin::init();
		GemMultilingual\Multisite::init();
		GemMultilingual\Cli::init();
	}

	public function activate() {
		GemMultilingual\Installer::init();
	}

	public function deactivate() {
		// Preserve data on deactivation; only uninstall.php removes tables/options.
	}
}

function gem_multilingual_start() {
	return GemMultilingual::init();
}

gem_multilingual_start();
