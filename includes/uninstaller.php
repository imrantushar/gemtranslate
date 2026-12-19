<?php
namespace GemMultilingual;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Removes everything GemMultilingual stored for one site.
 *
 * Used by uninstall.php (when "Remove all data on uninstall" is on) and by the
 * multisite site-deleted hook. It has no dependency on the rest of the plugin,
 * because uninstall.php runs without the plugin loaded.
 *
 * Deliberately left alone: generated language packs in wp-content/languages
 * (user-visible translation files other plugins may read) and the `locale` user
 * meta of people who never used GemMultilingual's language picker.
 */
class Uninstaller {

	/**
	 * Free, Pro and retired tables. Pro and retired ones may be absent, so each
	 * is dropped with IF EXISTS.
	 */
	const TABLES = [
		'languages', 'translation_groups', 'post_translations', 'term_translations',
		'menu_translations', 'strings', 'string_translations', 'slugs',
		// GemMultilingual Pro.
		'seo_meta', 'post_meta_translations', 'post_translation_revisions', 'assignments',
		// Retired.
		'jobs', 'translation_memory', 'glossary',
	];

	const OPTIONS = [
		'gemml_settings', 'gemml_version', 'gemml_db_version', 'gemml_first_install_time',
		'gemml_required_rewrite_flush', 'gemml_caps_granted', 'gemml_audit_summaries',
		'pro_db_version', // GemMultilingual Pro schema version.
	];

	const POST_META = [
		'_gemml_source_hash', '_gemml_group_id', '_gemml_source_lang',
		'_gemml_translation_of', '_gemml_lang', '_gemml_country',
	];

	const TRANSLATOR_ROLE = 'gemml_translator';
	const TRANSLATE_CAP   = 'gemml_translate_content';

	/**
	 * Remove all data for the current site (call inside switch_to_blog() on
	 * multisite).
	 */
	public static function remove_current_site() {
		self::delete_shadow_posts();
		self::delete_meta();
		self::remove_roles_and_caps();
		self::delete_options();
		self::drop_tables();
	}

	public static function drop_tables() {
		global $wpdb;
		foreach ( self::TABLES as $name ) {
			$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}gemml_{$name}" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		}
	}

	/**
	 * Shadow posts are real `wp_posts` rows (custom-layout translations), so
	 * dropping the tables would orphan them as published pages.
	 */
	private static function delete_shadow_posts() {
		global $wpdb;
		// Query the meta table directly: a WP_Query would go through
		// pre_get_posts, where the plugin's own filter hides shadows.
		do {
			$ids = $wpdb->get_col(
				$wpdb->prepare(
					"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s LIMIT 200",
					'_gemml_translation_of'
				)
			);
			foreach ( $ids as $id ) {
				wp_delete_post( (int) $id, true );
			}
			// A row whose post is already gone would repeat forever; clear it.
			foreach ( $ids as $id ) {
				delete_post_meta( (int) $id, '_gemml_translation_of' );
			}
		} while ( ! empty( $ids ) );
	}

	private static function delete_meta() {
		global $wpdb;
		foreach ( self::POST_META as $key ) {
			delete_post_meta_by_key( $key );
		}
		// Per-segment confirmation flags carry a dynamic suffix.
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->postmeta} WHERE meta_key LIKE %s", $wpdb->esc_like( '_gemml_seg_confirmed_' ) . '%' ) );
		delete_metadata( 'term', 0, '_gemml_group_id', '', true );

		// The picker mirrors its choice into WP's own `locale` user meta; undo
		// that for the people who used it, then drop our keys.
		$users = get_users( [ 'meta_key' => 'gemml_preferred_language', 'fields' => 'ID', 'number' => -1 ] ); // phpcs:ignore WordPress.DB.SlowDBQuery
		foreach ( $users as $user_id ) {
			delete_user_meta( (int) $user_id, 'locale' );
		}
		delete_metadata( 'user', 0, 'gemml_preferred_language', '', true );
		delete_metadata( 'user', 0, 'gemml_assigned_languages', '', true );
	}

	private static function remove_roles_and_caps() {
		// Anyone left with only the translator role would lose every capability
		// once it is removed; make them subscribers so they can still sign in.
		foreach ( get_users( [ 'role' => self::TRANSLATOR_ROLE, 'fields' => 'ID', 'number' => -1 ] ) as $user_id ) {
			$user = get_userdata( (int) $user_id );
			if ( $user ) {
				$user->remove_role( self::TRANSLATOR_ROLE );
				if ( empty( $user->roles ) ) {
					$user->add_role( 'subscriber' );
				}
			}
		}
		remove_role( self::TRANSLATOR_ROLE );
		foreach ( wp_roles()->role_objects as $role ) {
			if ( $role->has_cap( self::TRANSLATE_CAP ) ) {
				$role->remove_cap( self::TRANSLATE_CAP );
			}
		}
	}

	private static function delete_options() {
		global $wpdb;
		foreach ( self::OPTIONS as $option ) {
			delete_option( $option );
		}
		// Per-package audit results and cached wp.org lookups use dynamic names.
		foreach ( [ 'gemml\_audit\_%', '\_transient\_gemml\_%', '\_transient\_timeout\_gemml\_%' ] as $like ) {
			$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s", $like ) );
		}
	}
}
