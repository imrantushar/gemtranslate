<?php
namespace GemMultilingual;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Database {

	public static function init() {
		$self = new self();
		// Late on `init`, so post types and taxonomies are registered before the flush.
		add_action( 'init', [ $self, 'maybe_flush_rewrite_rules' ], 99 );
		// Run dbDelta on init when the stored schema version is behind the
		// constant. Idempotent — no-ops when versions match.
		add_action( 'init', [ Database\Migrator::class, 'maybe_upgrade' ], 5 );
	}

	public function maybe_flush_rewrite_rules() {
		if ( 'yes' === get_option( 'gemml_required_rewrite_flush' ) ) {
			update_option( 'gemml_required_rewrite_flush', 'no' );
			flush_rewrite_rules();
		}
	}
}
