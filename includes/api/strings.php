<?php
namespace GemMultilingual\API;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Io\AiImporter;
use GemMultilingual\I18n\PackGenerator;
use GemMultilingual\I18n\WporgImporter;
use GemMultilingual\Language\Context;
use GemMultilingual\StringScanner\Auditor;
use GemMultilingual\StringScanner\FileWalker;
use GemMultilingual\Translation\StringTranslator;

class Strings extends Controller {

	protected $rest_base = 'strings';

	public static function init() {
		$self = new self();
		add_action( 'rest_api_init', [ $self, 'register_routes' ] );
	}

	public function register_routes() {
		// ----- Legacy flat list (kept for the /strings/legacy power-user view) -----
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base,
			[
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => [ $this, 'index' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
				'args'                => [
					'page'     => [ 'type' => 'integer', 'default' => 1 ],
					'per_page' => [ 'type' => 'integer', 'default' => 50 ],
					'search'   => [ 'type' => 'string' ],
					'domain'   => [ 'type' => 'string' ],
					'lang'     => [ 'type' => 'string' ],
					'status'   => [ 'type' => 'string' ], // '', 'translated', 'untranslated'
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/domains',
			[
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => [ $this, 'domains' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/(?P<id>\d+)/translations/(?P<lang>[a-z0-9\-]{2,10})',
			[
				'methods'             => 'PUT',
				'callback'            => [ $this, 'save_translation' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/bulk',
			[
				'methods'             => 'PATCH',
				'callback'            => [ $this, 'bulk_save' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/scan',
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'scan' ],
				'permission_callback' => [ $this, 'permissions_check' ],
				'args'                => [
					'target' => [ 'type' => 'string', 'default' => 'active_theme' ],
					'path'   => [ 'type' => 'string' ],
				],
			]
		);

		// ----- New per-package endpoints (v1.4) -----
		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/packages',
			[
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => [ $this, 'list_packages' ],
				'permission_callback' => [ $this, 'permissions_check' ],
				'args'                => [
					'page'     => [ 'type' => 'integer', 'default' => 1 ],
					'per_page' => [ 'type' => 'integer', 'default' => 20 ],
					'search'   => [ 'type' => 'string', 'default' => '' ],
					'type'     => [ 'type' => 'string', 'default' => '' ],
					'slug'     => [ 'type' => 'string', 'default' => '' ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/packages/(?P<slug>[A-Za-z0-9_\-]+)/scan',
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'scan_package' ],
				'permission_callback' => [ $this, 'permissions_check' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/packages/(?P<slug>[A-Za-z0-9_\-]+)/(?P<lang>[a-z0-9\-]{2,10})/csv-import',
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'csv_import' ],
				'permission_callback' => [ $this, 'permissions_translate' ],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/packages/(?P<slug>[A-Za-z0-9_\-]+)/audit',
			[
				[
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => [ $this, 'get_audit' ],
					'permission_callback' => [ $this, 'permissions_check' ],
				],
				[
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => [ $this, 'run_audit' ],
					'permission_callback' => [ $this, 'permissions_check' ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/' . $this->rest_base . '/packages/(?P<slug>[A-Za-z0-9_\-]+)/(?P<lang>[a-z0-9\-]{2,10})/export',
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'export_package' ],
				'permission_callback' => [ $this, 'permissions_check' ],
			]
		);
	}

	// =====================================================================
	// Legacy endpoints
	// =====================================================================

	public function index( $request ) {
		$result = StringTranslator::list_strings( [
			'page'     => (int) $request->get_param( 'page' ),
			'per_page' => (int) $request->get_param( 'per_page' ),
			'search'   => sanitize_text_field( (string) $request->get_param( 'search' ) ),
			'domain'   => sanitize_text_field( (string) $request->get_param( 'domain' ) ),
			'lang'     => sanitize_key( $request->get_param( 'lang' ) ),
			'status'   => sanitize_key( $request->get_param( 'status' ) ),
			// Strings of posts the user may not translate are filtered out in SQL,
			// so neither rows, search hits nor totals reveal them.
			'post_contexts' => self::readable_post_string_contexts(),
		] );
		return $this->ok( $result['rows'], [
			'total'    => $result['total'],
			'page'     => $result['page'],
			'per_page' => $result['per_page'],
		] );
	}

	public function domains( $request ) {
		return $this->ok( StringTranslator::list_domains() );
	}

	public function save_translation( $request ) {
		$id   = (int) $request['id'];
		$lang = strtolower( $request['lang'] );
		if ( ! Context::is_active( $lang ) ) {
			return $this->fail( 'gemml_invalid_lang', __( 'Language is not active.', 'gem-multilingual' ), 422 );
		}
		$body   = $request->get_json_params() ?: $request->get_params();
		$value  = (string) ( $body['value'] ?? '' );
		$status = sanitize_key( $body['status'] ?? 'translated' );
		if ( ! StringTranslator::exists( $id ) ) {
			return $this->fail( 'gemml_not_found', __( 'String not found.', 'gem-multilingual' ), 404 );
		}
		if ( ! self::user_can_access_string( $id ) ) {
			return new \WP_Error(
				'gemml_forbidden_string',
				__( 'You are not allowed to translate this string.', 'gem-multilingual' ),
				[ 'status' => rest_authorization_required_code() ]
			);
		}
		$ok     = StringTranslator::save_translation( $id, $lang, $value, $status );
		if ( ! $ok ) {
			return $this->fail( 'gemml_save_failed', __( 'Could not save translation.', 'gem-multilingual' ), 500 );
		}
		return $this->ok( [ 'saved' => true, 'string_id' => $id, 'language_code' => $lang ] );
	}

	public function bulk_save( $request ) {
		$body  = $request->get_json_params() ?: $request->get_params();
		$rows  = $body['translations'] ?? [];
		$saved = 0;
		foreach ( $rows as $row ) {
			$lang = strtolower( (string) ( $row['language_code'] ?? '' ) );
			$id   = (int) ( $row['string_id'] ?? 0 );
			if ( ! $id || ! Context::is_active( $lang ) || ! StringTranslator::exists( $id ) ) {
				continue;
			}
			// The route has no `:lang` segment, so permissions_translate() could
			// not scope-check it. Check every row against the user's assignment.
			if ( ! \GemMultilingual\Admin\LanguageScope::can_translate( $lang ) ) {
				continue;
			}
			// Same object-level check as the single-string route.
			if ( ! self::user_can_access_string( $id ) ) {
				continue;
			}
			if ( StringTranslator::save_translation( $id, $lang, (string) ( $row['value'] ?? '' ), sanitize_key( $row['status'] ?? 'translated' ) ) ) {
				$saved++;
			}
		}
		return $this->ok( [ 'saved' => $saved ] );
	}

	public function scan( $request ) {
		$target = sanitize_key( $request->get_param( 'target' ) );
		$path   = sanitize_text_field( (string) $request->get_param( 'path' ) );

		switch ( $target ) {
			case 'active_theme':
				$dir = get_template_directory();
				break;
			case 'all_plugins':
				$dir = WP_PLUGIN_DIR;
				break;
			case 'custom':
				// An arbitrary server path is an admin-only, wp-content-only tool.
				if ( ! current_user_can( 'manage_options' ) ) {
					return $this->fail( 'gemml_forbidden', __( 'You do not have permission to scan custom paths.', 'gem-multilingual' ), 403 );
				}
				$real = $path ? realpath( $path ) : false;
				$root = realpath( WP_CONTENT_DIR );
				if ( ! $real || ! $root || ! is_dir( $real ) || 0 !== strpos( wp_normalize_path( $real ) . '/', wp_normalize_path( $root ) . '/' ) ) {
					return $this->fail( 'gemml_bad_path', __( 'Directory does not exist or is outside wp-content.', 'gem-multilingual' ), 422 );
				}
				$dir = wp_normalize_path( $real );
				break;
			default:
				return $this->fail( 'gemml_bad_target', __( 'Unknown scan target.', 'gem-multilingual' ), 422 );
		}

		$result = FileWalker::scan_directory( $dir );
		return $this->ok( array_merge( $result, [ 'target' => $target, 'directory' => $dir ] ) );
	}

	// =====================================================================
	// Per-package endpoints
	// =====================================================================

	/**
	 * Enumerate every installed plugin and theme, with per-language progress.
	 * Powers the new Strings landing page.
	 */
	public function list_packages( $request ) {
		$languages = Context::active_languages();
		$default   = Context::default_code();
		$lang_codes = [];
		foreach ( $languages as $code => $row ) {
			if ( $code !== $default ) {
				$lang_codes[] = $code;
			}
		}

		$summaries = get_option( self::AUDIT_SUMMARIES_OPTION, [] );
		$summaries = is_array( $summaries ) ? $summaries : [];

		$packages = array_merge( $this->collect_plugins(), $this->collect_themes() );

		usort( $packages, function ( $a, $b ) {
			// Group: themes after plugins; alphabetical within each.
			$by_type = strcmp( $a['type'], $b['type'] );
			if ( 0 !== $by_type ) {
				return $by_type;
			}
			return strcasecmp( $a['name'], $b['name'] );
		} );

		$counts = [ 'all' => count( $packages ), 'plugin' => 0, 'theme' => 0 ];
		foreach ( $packages as $pkg ) {
			$counts[ $pkg['type'] ] = ( $counts[ $pkg['type'] ] ?? 0 ) + 1;
		}

		$type     = sanitize_key( $request->get_param( 'type' ) );
		$search   = strtolower( sanitize_text_field( (string) $request->get_param( 'search' ) ) );
		$slug     = sanitize_text_field( (string) $request->get_param( 'slug' ) );
		$packages = array_values( array_filter( $packages, function ( $pkg ) use ( $type, $search, $slug ) {
			if ( '' !== $slug && $pkg['slug'] !== $slug ) {
				return false;
			}
			if ( '' !== $type && 'all' !== $type && $pkg['type'] !== $type ) {
				return false;
			}
			if ( '' === $search ) {
				return true;
			}
			return false !== strpos( strtolower( $pkg['name'] ), $search )
				|| false !== strpos( strtolower( $pkg['text_domain'] ), $search )
				|| false !== strpos( strtolower( $pkg['slug'] ), $search );
		} ) );

		$per_page    = max( 1, min( 100, (int) $request->get_param( 'per_page' ) ) );
		$total       = count( $packages );
		$total_pages = max( 1, (int) ceil( $total / $per_page ) );
		$page        = min( max( 1, (int) $request->get_param( 'page' ) ), $total_pages );
		$packages    = array_slice( $packages, ( $page - 1 ) * $per_page, $per_page );

		// Per-language progress is the expensive part: only compute it for the returned page.
		foreach ( $packages as &$pkg ) {
			// The wordpress.org lookup is a remote request, so it only runs for the
			// rows on this page, never for every installed package.
			$pkg['wp_org_hosted'] = $this->is_wporg_hosted( $pkg );
			$pkg['per_lang'] = StringTranslator::translation_progress( $pkg['text_domain'], $lang_codes );
			$pkg['audit']    = $summaries[ $pkg['slug'] ] ?? null;
		}
		unset( $pkg );

		return $this->ok(
			$packages,
			[
				'languages'   => $lang_codes,
				'total'       => $total,
				'total_pages' => $total_pages,
				'page'        => $page,
				'per_page'    => $per_page,
				'counts'      => $counts,
			]
		);
	}

	private function collect_plugins() {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}
		$rows = [];
		foreach ( get_plugins() as $file => $data ) {
			$slug   = dirname( $file );
			if ( '.' === $slug ) {
				$slug = basename( $file, '.php' );
			}
			$domain = (string) ( $data['TextDomain'] ?: $slug );
			// A plugin is either `dir/main.php` (scan the directory) or a single
			// file such as `hello.php` (scan only that file, never all of
			// plugins/). Resolve from the real file path `get_plugins()` returned.
			$path   = '.' === dirname( $file )
				? WP_PLUGIN_DIR . '/' . $file
				: WP_PLUGIN_DIR . '/' . dirname( $file );
			$rows[] = [
				'type'         => 'plugin',
				'slug'         => $slug,
				'name'         => (string) $data['Name'],
				'version'      => (string) $data['Version'],
				'text_domain'  => $domain,
				'path'         => $path,
				'string_count' => StringTranslator::count_strings( $domain ),
			];
		}
		return $rows;
	}

	/**
	 * Is this package listed on wordpress.org? Remote lookup, cached for a day.
	 *
	 * @param array $pkg Row from collect_plugins() / collect_themes().
	 * @return bool
	 */
	private function is_wporg_hosted( $pkg ) {
		return 'theme' === $pkg['type']
			? WporgImporter::is_hosted_theme( (string) $pkg['slug'] )
			: WporgImporter::is_hosted_plugin( (string) $pkg['slug'] );
	}

	private function collect_themes() {
		$rows = [];
		foreach ( wp_get_themes() as $slug => $theme ) {
			$domain = (string) ( $theme->get( 'TextDomain' ) ?: $slug );
			$rows[] = [
				'type'          => 'theme',
				'slug'          => (string) $slug,
				'name'          => (string) $theme->get( 'Name' ),
				'version'       => (string) $theme->get( 'Version' ),
				'text_domain'   => $domain,
				'path'          => $theme->get_stylesheet_directory(),
				'string_count'  => StringTranslator::count_strings( $domain ),
			];
		}
		return $rows;
	}

	public function scan_package( $request ) {
		$pkg = $this->resolve_package( (string) $request['slug'] );
		if ( is_wp_error( $pkg ) ) {
			return $pkg;
		}

		$pkg['wp_org_hosted'] = $this->is_wporg_hosted( $pkg );
		$scan = FileWalker::scan_directory( $pkg['path'] );

		// Pull existing WP.org translations into our table for all active languages.
		$languages = Context::active_languages();
		$default   = Context::default_code();
		$locales   = [];
		$codes     = [];
		foreach ( $languages as $code => $row ) {
			if ( $code === $default ) {
				continue;
			}
			$locales[] = (string) ( $row['locale'] ?? '' );
			$codes[]   = (string) $code;
		}
		$import = WporgImporter::import_for_package( $pkg['text_domain'], $locales, $codes );

		return $this->ok( array_merge( $scan, [
			'package'   => $pkg,
			'wporg'     => $import,
			'string_count' => StringTranslator::count_strings( $pkg['text_domain'] ),
		] ) );
	}

	/**
	 * Import a CSV (typically translated by an external AI model) into one
	 * plugin/theme. With `commit` false it only reports what would happen.
	 */
	public function csv_import( $request ) {
		$pkg = $this->resolve_package( (string) $request['slug'] );
		if ( is_wp_error( $pkg ) ) {
			return $pkg;
		}
		$lang = strtolower( (string) $request['lang'] );
		if ( ! Context::is_active( $lang ) || $lang === Context::default_code() ) {
			return $this->fail( 'gemml_invalid_lang', __( 'Pick an active, non-default language.', 'gem-multilingual' ), 422 );
		}

		$body      = $request->get_json_params() ?: $request->get_params();
		$rows      = AiImporter::parse( (string) ( $body['csv'] ?? '' ) );
		$overwrite = ! empty( $body['overwrite'] );
		$commit    = ! empty( $body['commit'] );

		if ( ! $rows ) {
			return $this->fail( 'gemml_empty_csv', __( 'No CSV rows found. Paste the full CSV, including the header line (id,source,context,target).', 'gem-multilingual' ), 422 );
		}

		$result = AiImporter::analyze( $rows, $pkg['text_domain'], $lang, $overwrite );

		$saved = 0;
		if ( $commit ) {
			foreach ( $result['valid'] as $id => $target ) {
				if ( ! self::user_can_access_string( $id ) ) {
					continue;
				}
				if ( StringTranslator::save_translation( $id, $lang, $target, 'translated' ) ) {
					$saved++;
				}
			}
		}

		return $this->ok( [
			'committed' => $commit,
			'saved'     => $saved,
			'counts'    => $result['counts'],
			'issues'    => $result['issues'],
		] );
	}

	// =====================================================================
	// Translation-readiness audit (missing/wrong text domain, hardcoded text)
	// =====================================================================

	const AUDIT_SUMMARIES_OPTION = 'gemml_audit_summaries';
	const AUDIT_MAX_FINDINGS     = 3000;

	private function audit_option( $slug ) {
		return 'gemml_audit_' . sanitize_key( $slug );
	}

	/** Stored findings + summary for one package (null when never audited). */
	public function get_audit( $request ) {
		$pkg = $this->resolve_package( (string) $request['slug'] );
		if ( is_wp_error( $pkg ) ) {
			return $pkg;
		}
		$stored = get_option( $this->audit_option( $pkg['slug'] ), null );
		return $this->ok( $stored ?: null );
	}

	/**
	 * Run one chunk of the audit. The client calls this repeatedly, passing the
	 * returned `next_offset`, until `done` is true. offset=0 starts afresh.
	 */
	public function run_audit( $request ) {
		$pkg = $this->resolve_package( (string) $request['slug'] );
		if ( is_wp_error( $pkg ) ) {
			return $pkg;
		}
		$body   = $request->get_json_params() ?: $request->get_params();
		$offset = max( 0, (int) ( $body['offset'] ?? 0 ) );
		$key    = $this->audit_option( $pkg['slug'] );

		$chunk = Auditor::run_chunk( $pkg['path'], $pkg['text_domain'], $offset );

		$data = ( $offset > 0 ) ? get_option( $key, null ) : null;
		if ( ! is_array( $data ) ) {
			$data = [
				'counts'   => [ 'missing_domain' => 0, 'wrong_domain' => 0, 'hardcoded' => 0, 'calls' => 0 ],
				'findings' => [],
			];
		}
		foreach ( $chunk['counts'] as $type => $n ) {
			$data['counts'][ $type ] = ( $data['counts'][ $type ] ?? 0 ) + $n;
		}
		// Counts stay exact; the stored list is capped to keep the option small.
		$room = max( 0, self::AUDIT_MAX_FINDINGS - count( $data['findings'] ) );
		$data['findings'] = array_merge( $data['findings'], array_slice( $chunk['findings'], 0, $room ) );

		$data['text_domain']  = $pkg['text_domain'];
		$data['total_files']  = $chunk['total_files'];
		$data['scanned_files'] = $chunk['next_offset'];
		$data['truncated']    = $data['counts']['missing_domain'] + $data['counts']['wrong_domain'] + $data['counts']['hardcoded'] > count( $data['findings'] );
		$data['updated_at']   = time();
		update_option( $key, $data, false );

		if ( $chunk['done'] ) {
			$summaries = get_option( self::AUDIT_SUMMARIES_OPTION, [] );
			$summaries = is_array( $summaries ) ? $summaries : [];
			$summaries[ $pkg['slug'] ] = [
				'missing_domain' => $data['counts']['missing_domain'],
				'wrong_domain'   => $data['counts']['wrong_domain'],
				'hardcoded'      => $data['counts']['hardcoded'],
				'calls'          => $data['counts']['calls'],
				'updated_at'     => $data['updated_at'],
			];
			update_option( self::AUDIT_SUMMARIES_OPTION, $summaries, false );
		}

		return $this->ok( [
			'done'          => $chunk['done'],
			'next_offset'   => $chunk['next_offset'],
			'total_files'   => $chunk['total_files'],
			'audit'         => $chunk['done'] ? $data : null,
		] );
	}

	public function export_package( $request ) {
		$pkg = $this->resolve_package( (string) $request['slug'] );
		if ( is_wp_error( $pkg ) ) {
			return $pkg;
		}
		$lang = strtolower( (string) $request['lang'] );
		if ( ! Context::is_active( $lang ) ) {
			return $this->fail( 'gemml_invalid_lang', __( 'Language is not active.', 'gem-multilingual' ), 422 );
		}
		$locale = $this->locale_for( $lang );
		if ( '' === $locale ) {
			return $this->fail( 'gemml_no_locale', __( 'Language has no locale configured.', 'gem-multilingual' ), 422 );
		}

		// The pack file is named after the text domain, and WordPress loads
		// `languages/plugins/{domain}-{locale}.mo` for every plugin using that
		// domain. If another installed package declares the same domain, this
		// export would replace that package's language files, so refuse.
		foreach ( array_merge( $this->collect_plugins(), $this->collect_themes() ) as $other ) {
			if ( $other['text_domain'] === $pkg['text_domain'] && ( $other['slug'] !== $pkg['slug'] || $other['type'] !== $pkg['type'] ) ) {
				return $this->fail(
					'gemml_domain_conflict',
					sprintf(
						/* translators: 1: text domain, 2: other package name. */
						__( 'The text domain "%1$s" is also used by "%2$s". Exporting would overwrite its language files.', 'gem-multilingual' ),
						$pkg['text_domain'],
						$other['name']
					),
					409
				);
			}
		}

		$body    = $request->get_json_params() ?: $request->get_params();
		$exclude = sanitize_key( $body['exclude_status'] ?? '' );

		$result = PackGenerator::generate( $lang, $locale, [
			'domain'         => $pkg['text_domain'],
			'exclude_status' => $exclude,
		] );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		return $this->ok( $result );
	}

	// =====================================================================
	// Helpers
	// =====================================================================

	private function resolve_package( $slug ) {
		$slug = sanitize_key( $slug );
		if ( '' === $slug ) {
			return $this->fail( 'gemml_bad_slug', __( 'Invalid package slug.', 'gem-multilingual' ), 422 );
		}
		// Try plugin first.
		foreach ( $this->collect_plugins() as $pkg ) {
			if ( $pkg['slug'] === $slug ) {
				return $pkg;
			}
		}
		foreach ( $this->collect_themes() as $pkg ) {
			if ( $pkg['slug'] === $slug ) {
				return $pkg;
			}
		}
		return $this->fail( 'gemml_not_found', __( 'Package not found.', 'gem-multilingual' ), 404 );
	}

	private function locale_for( $lang ) {
		$row = Context::active_languages()[ $lang ] ?? null;
		return $row ? (string) ( $row['locale'] ?? '' ) : '';
	}
}
