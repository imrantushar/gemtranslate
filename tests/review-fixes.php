<?php
/**
 * Regression checks for the WordPress.org review fixes: REST authorisation of
 * strings and post listings, output hardening, single-file plugin scanning,
 * safe PO/MO export and the MO importer.
 *
 * Run against a development site that has GemMultilingual active:
 *
 *     wp eval-file wp-content/plugins/gem-multilingual/tests/review-fixes.php
 *
 * It creates temporary languages, posts, users, plugins and language files, and
 * removes them in a `finally` block. Do not run it on a production site.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use GemMultilingual\Admin\LanguageScope;
use GemMultilingual\I18n\MoWriter;
use GemMultilingual\I18n\PackGenerator;
use GemMultilingual\I18n\WporgImporter;
use GemMultilingual\Language\Context;
use GemMultilingual\Translation\StringTranslator;
use GemMultilingual\Translation\TranslationLoader;

// WP-CLI is treated as operator-run and trusted; behave like a web request here.
add_filter( 'gemml_trust_cli_markup', '__return_false' );
$results = [];
$check   = function ( $name, $cond ) use ( &$results ) {
	$results[] = [ $name, (bool) $cond ];
};

$reg     = new \GemMultilingual\Language\LanguageRegistry();
$created = [];
$posts   = [];
$users   = [];
$files   = [];
$dirs    = [];
$roles   = [];

$lang_dir = trailingslashit( WP_LANG_DIR ) . 'plugins/';

$rest = function ( $method, $route, $params = [], $body = null ) {
	$r = new WP_REST_Request( $method, '/gemml/v1' . $route );
	foreach ( $params as $k => $v ) {
		$r->set_param( $k, $v );
	}
	if ( null !== $body ) {
		$r->set_header( 'content-type', 'application/json' );
		$r->set_body( wp_json_encode( $body ) );
	}
	return rest_do_request( $r );
};

try {
	foreach ( [ 'es' => 'es_ES', 'fr' => 'fr_FR' ] as $code => $loc ) {
		if ( ! isset( Context::active_languages()[ $code ] ) ) {
			$reg->insert( [ 'code' => $code, 'locale' => $loc, 'name' => 'Tmp ' . $code, 'native_name' => 'Tmp', 'active' => 1, 'position' => 9 ] );
			$created[] = $code;
		}
	}
	Context::flush();
	do_action( 'rest_api_init' );
	wp_mkdir_p( $lang_dir );

	$admin_id = (int) get_users( [ 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ] )[0];
	wp_set_current_user( $admin_id );

	$mkuser = function ( $role ) use ( &$users ) {
		$id = wp_insert_user( [ 'user_login' => 'tmp_' . $role . '_' . wp_generate_password( 6, false ), 'user_pass' => wp_generate_password(), 'role' => $role ] );
		$users[] = $id;
		return $id;
	};
	$tid = $mkuser( 'gemml_translator' );          // Translator limited to Spanish.
	LanguageScope::set_for_user( $tid, [ 'es' ] );
	add_role( 'tmp_edit_others', 'Tmp edit others', [ 'read' => true, 'edit_posts' => true, 'edit_others_posts' => true, 'gemml_translate_content' => true ] );
	$roles[] = 'tmp_edit_others';
	$eid = $mkuser( 'tmp_edit_others' );           // Can edit others' posts, cannot read private ones.

	// ---------- Fixtures ----------
	$pub   = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'TMP pub', 'post_author' => $admin_id ] );
	$draft = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'draft', 'post_title' => 'TMP draft', 'post_author' => $admin_id ] );
	$priv  = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'private', 'post_title' => 'TMP priv', 'post_author' => $admin_id ] );
	$prot  = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'TMP prot', 'post_password' => 'pw', 'post_author' => $admin_id ] );
	array_push( $posts, $pub, $draft, $priv, $prot );

	// Post-derived strings: a title and a block text per post, as the editors store them.
	$sid = [];
	foreach ( [ 'pub' => $pub, 'draft' => $draft, 'priv' => $priv, 'prot' => $prot ] as $k => $pid ) {
		TranslationLoader::save_string_translation( $pid, 'es', 'title', 'ZZTITLE ' . $k, '' );
		TranslationLoader::save_string_translation( $pid, 'es', 'blocks.0', 'ZZBLOCK ' . $k, 'Bloque ' . $k );
		$ctx         = TranslationLoader::string_context_for_group( TranslationLoader::group_id_for_post( $pid ) );
		$sid[ $k ]   = StringTranslator::register_string( 'ZZBLOCK ' . $k, 'gemml:post', $ctx );
		$sid[ $k . '_title' ] = StringTranslator::register_string( 'ZZTITLE ' . $k, 'gemml:post', $ctx );
	}
	// A string from code, not tied to any post.
	$sid['code'] = StringTranslator::register_string( 'ZZCODE visible', 'tmp-review-domain', '' );

	$list = function ( $uid, $search = 'ZZ', $lang = 'es' ) use ( $rest ) {
		wp_set_current_user( $uid );
		$res = $rest( 'GET', '/strings', [ 'search' => $search, 'lang' => $lang, 'per_page' => 100 ] );
		return $res;
	};
	$sources = function ( $res ) {
		$d = $res->get_data();
		return $res->is_error() || ! isset( $d['data'] ) ? [] : wp_list_pluck( $d['data'], 'source' );
	};

	// ---------- R1: unauthorised user reads private post's strings ----------
	$res = $list( $tid );
	$src = $sources( $res );
	$check( 'R1 translator: strings list OK (' . $res->get_status() . ')', 200 === $res->get_status() );
	$check( 'R1 translator sees published post strings', in_array( 'ZZBLOCK pub', $src, true ) && in_array( 'ZZTITLE pub', $src, true ) );
	$check( 'R1 translator: draft strings hidden', ! in_array( 'ZZBLOCK draft', $src, true ) && ! in_array( 'ZZTITLE draft', $src, true ) );
	$check( 'R1 translator: private strings hidden', ! in_array( 'ZZBLOCK priv', $src, true ) && ! in_array( 'ZZTITLE priv', $src, true ) );
	$check( 'R1 translator: password-protected strings hidden', ! in_array( 'ZZBLOCK prot', $src, true ) );
	$check( 'R1 translator still sees code strings', in_array( 'ZZCODE visible', $src, true ) );
	$total_t = (int) ( $res->get_data()['meta']['total'] ?? -1 );
	$check( 'R1 translator: total does not count hidden rows (' . $total_t . ')', 3 === $total_t ); // published title + block, and the code string
	// Discovery through search: a term that only exists in a hidden post returns nothing.
	$res = $list( $tid, 'ZZBLOCK draft' );
	$check( 'R1 search for hidden text finds nothing', 0 === (int) ( $res->get_data()['meta']['total'] ?? -1 ) );
	$res = $list( $tid, 'ZZ', '' );
	$check( 'R1 no-lang listing also filtered', ! in_array( 'ZZBLOCK priv', $sources( $res ), true ) );
	$res = $list( $admin_id );
	$check( 'R1 admin sees draft/private/protected strings', count( array_intersect( [ 'ZZBLOCK draft', 'ZZBLOCK priv', 'ZZBLOCK prot' ], $sources( $res ) ) ) === 3 );
	$res = $list( $eid );
	$src = $sources( $res );
	$check( 'R1 editor-ish user (edit_others_posts): sees draft, not private', in_array( 'ZZBLOCK draft', $src, true ) && ! in_array( 'ZZBLOCK priv', $src, true ) );

	$value_of = function ( $string_id, $lang = 'es' ) {
		global $wpdb;
		return (string) $wpdb->get_var( $wpdb->prepare( 'SELECT value FROM %i WHERE string_id = %d AND language_code = %s', \GemMultilingual\Helper::table( 'string_translations' ), $string_id, $lang ) );
	};

	// ---------- R2/R3: write to another post's string / tampered string ID ----------
	wp_set_current_user( $tid );
	$res = $rest( 'PUT', '/strings/' . $sid['pub'] . '/translations/es', [ 'id' => $sid['pub'], 'lang' => 'es' ], [ 'value' => 'Hola pub' ] );
	$check( 'R2 translator can save a published post string (' . $res->get_status() . ')', 200 === $res->get_status() );
	foreach ( [ 'draft', 'priv', 'prot', 'draft_title' ] as $k ) {
		$res = $rest( 'PUT', '/strings/' . $sid[ $k ] . '/translations/es', [ 'id' => $sid[ $k ], 'lang' => 'es' ], [ 'value' => 'HACK ' . $k ] );
		$check( "R3 swapping string id to '$k' denied (" . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) && 0 !== strpos( $value_of( $sid[ $k ] ), 'HACK' ) );
	}
	$res = $rest( 'PATCH', '/strings/bulk', [], [ 'translations' => [
		[ 'string_id' => $sid['pub'], 'language_code' => 'es', 'value' => 'bulk pub' ],
		[ 'string_id' => $sid['draft'], 'language_code' => 'es', 'value' => 'bulk HACK' ],
		[ 'string_id' => $sid['priv'], 'language_code' => 'es', 'value' => 'bulk HACK' ],
	] ] );
	$check( 'R3 bulk: only the authorised row saved (' . ( $res->get_data()['data']['saved'] ?? '?' ) . ')', 1 === (int) ( $res->get_data()['data']['saved'] ?? -1 ) && 'Bloque draft' === $value_of( $sid['draft'] ) && 'Bloque priv' === $value_of( $sid['priv'] ) && 'bulk pub' === $value_of( $sid['pub'] ) );
	$res = $rest( 'GET', '/posts/' . $draft . '/units/es', [ 'id' => $draft, 'lang' => 'es' ] );
	$check( 'R3 post units of a draft denied (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );

	// ---------- R4: another language without permission ----------
	$res = $rest( 'PUT', '/strings/' . $sid['pub'] . '/translations/fr', [ 'id' => $sid['pub'], 'lang' => 'fr' ], [ 'value' => 'Bonjour' ] );
	$check( 'R4 out-of-scope language denied on PUT (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );
	$res = $list( $tid, 'ZZ', 'fr' );
	$check( 'R4 out-of-scope language denied on list (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );
	$res = $rest( 'PATCH', '/strings/bulk', [], [ 'translations' => [ [ 'string_id' => $sid['pub'], 'language_code' => 'fr', 'value' => 'bulk fr' ] ] ] );
	$check( 'R4 bulk out-of-scope language skipped', 0 === (int) ( $res->get_data()['data']['saved'] ?? -1 ) );

	// ---------- R5: unpublished posts in the post listing ----------
	$ids_for = function ( $uid, $status ) use ( $rest ) {
		wp_set_current_user( $uid );
		$res = $rest( 'GET', '/posts', [ 'post_type' => 'post', 'status' => $status, 'per_page' => 100, 'search' => 'TMP' ] );
		$d   = $res->get_data();
		return [ $res->get_status(), ! $res->is_error() && isset( $d['data'] ) && is_array( $d['data'] ) ? wp_list_pluck( $d['data'], 'id' ) : [], (int) ( $d['meta']['total'] ?? -1 ) ];
	};
	foreach ( [ 'any', 'draft', 'private', 'publish' ] as $st ) {
		[ $code, $ids, $total ] = $ids_for( $tid, $st );
		$check( "R5 translator status=$st: no draft/private (" . $code . ')', 200 === $code && ! in_array( $draft, $ids, true ) && ! in_array( $priv, $ids, true ) && ! in_array( $prot, $ids, true ) && in_array( $pub, $ids, true ) );
	}
	[ $code, $ids, $total ] = $ids_for( $eid, 'private' );
	$check( 'R5 edit_others_posts without read_private_posts: private post not listed (' . count( $ids ) . ', total ' . $total . ')', 200 === $code && ! in_array( $priv, $ids, true ) && 0 === $total );
	[ $code, $ids, $total ] = $ids_for( $eid, 'draft' );
	$check( 'R5 edit_others_posts user sees drafts', in_array( $draft, $ids, true ) );
	[ $code, $ids, $total ] = $ids_for( $admin_id, 'private' );
	$check( 'R5 admin sees private posts', in_array( $priv, $ids, true ) );
	foreach ( [ 'trash', 'auto-draft', 'inherit', 'bogus' ] as $st ) {
		[ $code ] = $ids_for( $admin_id, $st );
		$check( "R5 status=$st rejected (" . $code . ')', 422 === $code );
	}

	// ---------- R6: stored XSS in translations ----------
	wp_set_current_user( $tid );
	$evil = '<p>ok</p><script>alert(1)</script><img src=x onerror=alert(2)>';
	$res  = $rest( 'PUT', '/strings/' . $sid['pub'] . '/translations/es', [ 'id' => $sid['pub'], 'lang' => 'es' ], [ 'value' => $evil ] );
	global $wpdb;
	$stored = (string) $wpdb->get_var( $wpdb->prepare( 'SELECT value FROM %i WHERE string_id = %d AND language_code = %s', \GemMultilingual\Helper::table( 'string_translations' ), $sid['pub'], 'es' ) );
	$check( 'R6 translator string: script/onerror stripped on save', false === stripos( $stored, '<script' ) && false === stripos( $stored, 'onerror' ) && false !== strpos( $stored, '<p>ok</p>' ) );
	TranslationLoader::save_translation( $pub, 'es', [ 'title' => 'T ' . $evil, 'content' => $evil, 'excerpt' => $evil, 'translation_mode' => 'custom_layout', 'status' => 'publish' ] );
	// Simulate a row that reached the table without the save filter (legacy / direct SQL).
	wp_set_current_user( $admin_id );
	$gid = TranslationLoader::group_id_for_post( $pub );
	$wpdb->update( \GemMultilingual\Helper::table( 'post_translations' ), [ 'title' => 'Hola ' . $evil, 'excerpt' => $evil, 'content' => $evil ], [ 'group_id' => $gid, 'language_code' => 'es' ] );
	TranslationLoader::invalidate_post( $pub );
	Context::set( 'es' );
	wp_set_current_user( 0 );
	$GLOBALS['post'] = get_post( $pub );
	$title   = apply_filters( 'the_title', 'src', $pub );
	$excerpt = apply_filters( 'get_the_excerpt', 'src', get_post( $pub ) );
	$check( 'R6 render: title stripped of script/onerror', false === stripos( $title, '<script' ) && false === stripos( $title, 'onerror' ) && false !== strpos( $title, 'Hola' ) );
	$check( 'R6 render: excerpt stripped of script/onerror', false === stripos( $excerpt, '<script' ) && false === stripos( $excerpt, 'onerror' ) );
	$pt      = new \GemMultilingual\Translation\PostTranslator();
	$content = $pt->filter_content( 'src' );
	$check( 'R6 render: body stripped of script/onerror by default, markup kept', false === stripos( $content, '<script' ) && false === stripos( $content, 'onerror' ) && false !== strpos( $content, '<p>ok</p>' ) );
	$blocks = '<!-- wp:paragraph --><p>x</p><!-- /wp:paragraph -->';
	$wpdb->update( \GemMultilingual\Helper::table( 'post_translations' ), [ 'content' => $blocks ], [ 'group_id' => $gid, 'language_code' => 'es' ] );
	TranslationLoader::invalidate_post( $pub );
	$check( 'R6 render: block comments survive', false !== strpos( $pt->filter_content( 'src' ), '<!-- wp:paragraph -->' ) );
	$embed = '<figure><iframe src="https://www.youtube.com/embed/abc" width="560" height="315" allowfullscreen></iframe></figure>'
		. '<iframe src="https://evil.example/x"></iframe><iframe src="javascript:alert(1)"></iframe><iframe src="http://www.youtube.com/embed/p"></iframe>'
		. '<a href="javascript:alert(1)" onclick="alert(1)">l</a><video controls src="https://example.com/a.mp4"></video><b style="color:red">b</b>';
	$wpdb->update( \GemMultilingual\Helper::table( 'post_translations' ), [ 'content' => $embed ], [ 'group_id' => $gid, 'language_code' => 'es' ] );
	TranslationLoader::invalidate_post( $pub );
	$out = $pt->filter_content( 'src' );
	$check( 'R6 render: YouTube iframe kept', false !== strpos( $out, 'youtube.com/embed/abc' ) );
	$check( 'R6 render: iframe from other host / javascript: / http removed', false === strpos( $out, 'evil.example' ) && false === stripos( $out, 'javascript:' ) && false === strpos( $out, 'http://www.youtube.com' ) );
	$check( 'R6 render: onclick removed, video and inline style kept', false === stripos( $out, 'onclick' ) && false !== strpos( $out, '<video' ) );
	add_filter( 'gemml_kses_translated_content', '__return_false' );
	$wpdb->update( \GemMultilingual\Helper::table( 'post_translations' ), [ 'content' => $evil ], [ 'group_id' => $gid, 'language_code' => 'es' ] );
	TranslationLoader::invalidate_post( $pub );
	$off = $pt->filter_content( 'src' );
	remove_filter( 'gemml_kses_translated_content', '__return_false' );
	$check( 'R6 render: site can opt out with the filter', false !== stripos( $off, '<script' ) );
	Context::set( 'en' );
	unset( $GLOBALS['post'] );
	// The shortcode may not register strings in internal domains.
	wp_set_current_user( $admin_id );
	do_shortcode( '[gem_multilingual_string context="gemml:post" name="post:' . $gid . '"]ZZSHORT injected[/gem_multilingual_string]' );
	$leaked = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE source = %s AND domain = %s', \GemMultilingual\Helper::table( 'strings' ), 'ZZSHORT injected', 'gemml:post' ) );
	$check( 'R6 shortcode cannot register strings in the gemml:post domain', 0 === $leaked );
	$wpdb->delete( \GemMultilingual\Helper::table( 'strings' ), [ 'source' => 'ZZSHORT injected' ] );

	// ---------- R7: source deleted / group shared ----------
	wp_set_current_user( $tid );
	$orphan_post = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'TMP orphan', 'post_author' => $admin_id ] );
	$posts[]     = $orphan_post;
	TranslationLoader::save_string_translation( $orphan_post, 'es', 'x', 'ZZORPHAN text', '' );
	$octx = TranslationLoader::string_context_for_group( TranslationLoader::group_id_for_post( $orphan_post ) );
	$oid  = StringTranslator::register_string( 'ZZORPHAN text', 'gemml:post', $octx );
	$res  = $rest( 'PUT', '/strings/' . $oid . '/translations/es', [ 'id' => $oid, 'lang' => 'es' ], [ 'value' => 'ok' ] );
	$check( 'R7 published post string writable before delete (' . $res->get_status() . ')', 200 === $res->get_status() );
	wp_delete_post( $orphan_post, true );
	$res = $rest( 'PUT', '/strings/' . $oid . '/translations/es', [ 'id' => $oid, 'lang' => 'es' ], [ 'value' => 'after delete' ] );
	$check( 'R7 string of a deleted post denied to translator (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );
	$check( 'R7 orphan string hidden from translator listing', ! in_array( 'ZZORPHAN text', $sources( $list( $tid ) ), true ) );
	wp_set_current_user( $admin_id );
	$res = $rest( 'PUT', '/strings/' . $oid . '/translations/es', [ 'id' => $oid, 'lang' => 'es' ], [ 'value' => 'admin cleanup' ] );
	$check( 'R7 admin can still manage orphan string', 200 === $res->get_status() );
	// A duplicated post that copied the group id: every owner must be authorised.
	$dup = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'draft', 'post_title' => 'TMP dup', 'post_author' => $admin_id ] );
	$posts[] = $dup;
	update_post_meta( $dup, '_gemml_group_id', TranslationLoader::group_id_for_post( $pub ) );
	wp_set_current_user( $tid );
	$res = $rest( 'PUT', '/strings/' . $sid['pub'] . '/translations/es', [ 'id' => $sid['pub'], 'lang' => 'es' ], [ 'value' => 'via dup' ] );
	$check( 'R7 group shared with a draft: translator denied (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );
	delete_post_meta( $dup, '_gemml_group_id' );
	// Existing translations were preserved.
	$check( 'R7 existing translation rows untouched by the checks', StringTranslator::has_translation( $sid['pub'], 'es' ) );

	// ---------- W1: string-only pages keep the author's own HTML, filter only the translations ----------
	wp_set_current_user( $admin_id );
	$w_src = '<!-- wp:paragraph --><p>ZZW1 Source one</p><!-- /wp:paragraph -->'
		. '<!-- wp:html --><form action="/x"><input name="a"></form><script>window.srcOk=1</script><svg><circle r="1"/></svg><!-- /wp:html -->';
	$w_id  = wp_insert_post( [ 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'TMP w1', 'post_content' => $w_src, 'post_author' => $admin_id ] );
	array_push( $posts, $w_id );
	$w_bad = 'Uno<script>evil()</script><img src=x onerror=a()><b>b</b>';
	TranslationLoader::save_string_translation( $w_id, 'es', 'blocks.0', 'ZZW1 Source one', $w_bad );
	Context::set( 'es' );
	wp_set_current_user( 0 );
	$GLOBALS['post'] = get_post( $w_id );
	$w_out = ( new \GemMultilingual\Translation\PostTranslator() )->filter_content( $GLOBALS['post']->post_content );
	$check( 'W1 author HTML (form, script, svg) survives on the translated page', false !== strpos( $w_out, '<form' ) && false !== strpos( $w_out, 'window.srcOk=1' ) && false !== strpos( $w_out, '<svg' ) );
	$check( 'W1 injected script/onerror in the translation is removed, text and <b> kept', false === strpos( $w_out, 'evil()' ) && false === stripos( $w_out, 'onerror' ) && false !== strpos( $w_out, 'Uno' ) && false !== strpos( $w_out, '<b>b</b>' ) );
	Context::set( 'en' );
	wp_set_current_user( $admin_id );
	$rows = \GemMultilingual\Translation\PostFieldTranslator::enumerate_fields( get_post( $w_id ), 'es' );
	$mine = wp_list_filter( $rows, [ 'source' => 'ZZW1 Source one' ] );
	$mine = reset( $mine );
	$check( 'W1 admin editor still sees the stored value unchanged', $mine && $w_bad === $mine['translation'] );
	unset( $GLOBALS['post'] );

	// ---------- N1: menu items pointing at unpublished pages ----------
	wp_set_current_user( $admin_id );
	$menu_id  = wp_create_nav_menu( 'TMP review menu ' . wp_generate_password( 4, false ) );
	$m_pub    = wp_update_nav_menu_item( $menu_id, 0, [ 'menu-item-title' => 'TMP link public', 'menu-item-object' => 'post', 'menu-item-object-id' => $pub, 'menu-item-type' => 'post_type', 'menu-item-status' => 'publish' ] );
	$m_draft  = wp_update_nav_menu_item( $menu_id, 0, [ 'menu-item-title' => 'TMP link draft', 'menu-item-object' => 'post', 'menu-item-object-id' => $draft, 'menu-item-type' => 'post_type', 'menu-item-status' => 'publish' ] );
	$m_custom = wp_update_nav_menu_item( $menu_id, 0, [ 'menu-item-title' => 'TMP link custom', 'menu-item-url' => 'https://example.com/', 'menu-item-type' => 'custom', 'menu-item-status' => 'publish' ] );
	$menu_titles = function ( $uid ) use ( $rest, $menu_id ) {
		wp_set_current_user( $uid );
		$res = $rest( 'GET', '/menus/' . $menu_id . '/items', [ 'id' => $menu_id ] );
		$d   = $res->get_data();
		return [ $res->is_error() ? [] : wp_list_pluck( $d['data'], 'title' ), (int) ( $d['meta']['total'] ?? -1 ) ];
	};
	[ $titles, $mtotal ] = $menu_titles( $tid );
	$check( 'N1 translator: item to draft page hidden, public and custom shown (total ' . $mtotal . ')', ! in_array( 'TMP link draft', $titles, true ) && in_array( 'TMP link public', $titles, true ) && in_array( 'TMP link custom', $titles, true ) && 2 === $mtotal );
	[ $titles ] = $menu_titles( $admin_id );
	$check( 'N1 admin sees the draft-page item too', in_array( 'TMP link draft', $titles, true ) );
	wp_set_current_user( $tid );
	$res = $rest( 'PUT', '/menus/items/' . $m_draft . '/translations/es', [ 'item_id' => $m_draft, 'lang' => 'es' ], [ 'title' => 'HACK' ] );
	$check( 'N1 translator cannot save a translation for the draft-page item (' . $res->get_status() . ')', in_array( $res->get_status(), [ 401, 403 ], true ) );
	$res = $rest( 'PUT', '/menus/items/' . $m_pub . '/translations/es', [ 'item_id' => $m_pub, 'lang' => 'es' ], [ 'title' => 'Enlace' ] );
	$check( 'N1 translator can save for a public item (' . $res->get_status() . ')', 200 === $res->get_status() );
	wp_set_current_user( $admin_id );
	foreach ( [ $m_pub, $m_draft, $m_custom ] as $mi ) {
		$wpdb->delete( \GemMultilingual\Helper::table( 'menu_translations' ), [ 'menu_item_id' => $mi ] );
	}
	wp_delete_nav_menu( $menu_id );

	// ---------- O1: stored values are filtered again on output (term, menu, layout, gettext) ----------
	// Written as an administrator (unfiltered_html), so the save filter lets the markup through,
	// which stands in for any route that bypasses it.
	wp_set_current_user( $admin_id );
	$bad = 'Name <script>alert(1)</script><img src=x onerror=alert(2)><b>bold</b>';
	$check( 'O1 helper: plain text untouched', 'Tom & Jerry' === \GemMultilingual\Helper::kses_output( 'Tom & Jerry' ) );
	$check( 'O1 helper: script/onerror removed, <b> kept', false === stripos( \GemMultilingual\Helper::kses_output( $bad ), 'script' ) && false === stripos( \GemMultilingual\Helper::kses_output( $bad ), 'onerror' ) && false !== strpos( \GemMultilingual\Helper::kses_output( $bad ), '<b>bold</b>' ) );
	add_filter( 'gemml_kses_translated_content', '__return_false' );
	$check( 'O1 helper: opt-out filter returns raw', false !== strpos( \GemMultilingual\Helper::kses_output( $bad ), '<script>' ) );
	remove_filter( 'gemml_kses_translated_content', '__return_false' );

	$term = wp_insert_term( 'TMP term ' . wp_generate_password( 4, false ), 'category' );
	$tid_term = (int) $term['term_id'];
	\GemMultilingual\Translation\TermTranslator::save( $tid_term, 'es', [ 'name' => $bad, 'description' => $bad, 'slug' => '' ] );
	Context::set( 'es' );
	wp_set_current_user( 0 );
	$t = get_term( $tid_term, 'category' );
	$check( 'O1 term name/description filtered on output', $t && false === stripos( $t->name . $t->description, '<script' ) && false === stripos( $t->name . $t->description, 'onerror' ) && false !== strpos( $t->name, '<b>bold</b>' ) );
	Context::set( 'en' );
	wp_set_current_user( $admin_id );

	$menu2 = wp_create_nav_menu( 'TMP o1 menu ' . wp_generate_password( 4, false ) );
	$mi    = wp_update_nav_menu_item( $menu2, 0, [ 'menu-item-title' => 'TMP o1 item', 'menu-item-url' => 'https://example.com/', 'menu-item-type' => 'custom', 'menu-item-status' => 'publish' ] );
	\GemMultilingual\Translation\MenuTranslator::save( $mi, 'es', [ 'title' => $bad ] );
	Context::set( 'es' );
	$items = wp_get_nav_menu_items( $menu2 );
	$items = ( new \GemMultilingual\Translation\MenuTranslator() )->filter_menu( $items );
	$check( 'O1 menu title filtered on output', $items && false === stripos( $items[0]->title, '<script' ) && false === stripos( $items[0]->title, 'onerror' ) && false !== strpos( $items[0]->title, '<b>bold</b>' ) );
	Context::set( 'en' );
	$wpdb->delete( \GemMultilingual\Helper::table( 'menu_translations' ), [ 'menu_item_id' => $mi ] );
	wp_delete_nav_menu( $menu2 );
	$wpdb->delete( \GemMultilingual\Helper::table( 'term_translations' ), [ 'term_id' => $tid_term ] );
	wp_delete_term( $tid_term, 'category' );

	$gt_id = StringTranslator::register_string( 'ZZGETTEXT source', 'tmp-gt-domain', '' );
	StringTranslator::save_translation( $gt_id, 'es', $bad, 'translated' );
	Context::set( 'es' );
	$gt = ( new StringTranslator() )->filter_gettext( 'ZZGETTEXT source', 'ZZGETTEXT source', 'tmp-gt-domain' );
	$check( 'O1 gettext map filtered on output', false === stripos( $gt, '<script' ) && false === stripos( $gt, 'onerror' ) && false !== strpos( $gt, '<b>bold</b>' ) );
	Context::set( 'en' );
	StringTranslator::flush_runtime_cache();

	// Layout (template part / pattern / navigation block text).
	$lay_src = 'ZZLAYOUT Hello';
	\GemMultilingual\Translation\LayoutTranslator::save( $lay_src, 'es', $bad, false );
	$stack = new ReflectionProperty( \GemMultilingual\Translation\LayoutTranslator::class, 'stack' );
	$stack->setAccessible( true );
	$stack->setValue( null, [ 'core/template-part' ] );
	Context::set( 'es' );
	$block = parse_blocks( '<!-- wp:paragraph --><p>' . $lay_src . '</p><!-- /wp:paragraph -->' )[0];
	$lt    = new \GemMultilingual\Translation\LayoutTranslator();
	$out   = $lt->translate_block( $block );
	$html  = (string) ( $out['innerHTML'] ?? '' ) . wp_json_encode( $out['innerContent'] ?? [] );
	$check( 'O1 layout string filtered on output', false !== strpos( $html, 'bold' ) && false === stripos( $html, '<script' ) && false === stripos( $html, 'onerror' ) );
	Context::set( 'en' );
	$stack->setValue( null, [] );

	// ---------- T1: text that visitors see but was not translatable ----------
	$samples = [
		'core/home-link'              => [ 'label', 'Home' ],
		'core/social-link'            => [ 'label', 'Follow us' ],
		'core/more'                   => [ 'customText', 'Keep reading' ],
		'core/read-more'              => [ 'content', 'Continue' ],
		'core/post-excerpt'           => [ 'moreText', 'Read the rest' ],
		'core/post-terms'             => [ 'prefix', 'Filed under ' ],
		'core/query-pagination-next'  => [ 'label', 'Older posts' ],
		'core/comments-pagination-previous' => [ 'label', 'Earlier comments' ],
		'core/navigation-link'        => [ 'description', 'Our story' ],
	];
	$missing = [];
	foreach ( $samples as $bname => $pair ) {
		$markup = '<!-- wp:' . substr( $bname, 5 ) . ' ' . wp_json_encode( [ $pair[0] => $pair[1] ] ) . ' /-->';
		$found  = array_filter(
			\GemMultilingual\Translation\BlockParser::extract( $markup ),
			static function ( $f ) use ( $pair ) {
				return $f['value'] === $pair[1];
			}
		);
		if ( ! $found ) {
			$missing[] = $bname . '.' . $pair[0];
		}
	}
	$check( 'T1 visible block attributes are extracted' . ( $missing ? ' (missing: ' . implode( ', ', $missing ) . ')' : '' ), ! $missing );

	// End to end: translate the attribute and render the real block.
	$social = '<!-- wp:social-links --><ul class="wp-block-social-links"><!-- wp:social-link {"url":"https://example.com","service":"wordpress","label":"Follow us"} /--></ul><!-- /wp:social-links -->';
	$fields = \GemMultilingual\Translation\BlockParser::extract( $social );
	$trans  = [];
	foreach ( $fields as $f ) {
		if ( 'Follow us' === $f['value'] ) {
			$trans[ $f['path'] ] = 'Siguenos';
		}
	}
	$rendered = do_blocks( \GemMultilingual\Translation\BlockParser::apply( $social, $trans ) );
	$check( 'T1 social-link label translated in the rendered block', false !== strpos( $rendered, 'Siguenos' ) && false === strpos( $rendered, 'Follow us' ) );

	// Classic widgets / site title go through the same output guard.
	$cl = new \GemMultilingual\Translation\ClassicLayout();
	\GemMultilingual\Translation\LayoutTranslator::save( 'ZZCLASSIC title', 'es', $bad, false );
	Context::set( 'es' );
	wp_set_current_user( 0 );
	$ct = $cl->translate_text( 'ZZCLASSIC title' );
	$check( 'O1 classic widget/site-title text filtered on output', false === stripos( $ct, '<script' ) && false === stripos( $ct, 'onerror' ) && false !== strpos( $ct, '<b>bold</b>' ) );
	Context::set( 'en' );
	wp_set_current_user( $admin_id );

	// ---------- P1: single-file and nested plugin scanning ----------
	wp_set_current_user( $admin_id );
	$single = WP_PLUGIN_DIR . '/tmp-single-review.php';
	file_put_contents( $single, "<?php\n/*\nPlugin Name: Tmp Single Review\nText Domain: tmp-single-dom\n*/\n\$a = __( 'ZZSINGLE hello', 'tmp-single-dom' );\n" );
	$files[] = $single;
	$ddir = WP_PLUGIN_DIR . '/tmp-dir-review';
	wp_mkdir_p( $ddir . '/inc' );
	file_put_contents( $ddir . '/tmp-dir-review.php', "<?php\n/*\nPlugin Name: Tmp Dir Review\nText Domain: tmp-dir-dom\n*/\n" );
	file_put_contents( $ddir . '/inc/x.php', "<?php\n\$a = __( 'ZZNESTED hello', 'tmp-dir-dom' );\n" );
	$files[] = $ddir . '/inc/x.php';
	$files[] = $ddir . '/tmp-dir-review.php';
	$dirs[]  = $ddir . '/inc';
	$dirs[]  = $ddir;
	wp_clean_plugins_cache( false );

	$res  = $rest( 'GET', '/strings/packages', [ 'per_page' => 100, 'search' => 'tmp-' ] );
	$pk   = [];
	foreach ( (array) ( $res->get_data()['data'] ?? [] ) as $row ) {
		$pk[ $row['slug'] ] = $row;
	}
	$check( 'P1 single-file plugin listed with slug from file name', isset( $pk['tmp-single-review'] ) );
	$check( 'P1 single-file plugin path is the file, not plugins/<slug>', isset( $pk['tmp-single-review'] ) && wp_normalize_path( $single ) === wp_normalize_path( $pk['tmp-single-review']['path'] ) );
	$check( 'P1 directory plugin path is its directory', isset( $pk['tmp-dir-review'] ) && wp_normalize_path( $ddir ) === wp_normalize_path( $pk['tmp-dir-review']['path'] ) );
	$res = $rest( 'POST', '/strings/packages/tmp-single-review/scan', [ 'slug' => 'tmp-single-review' ] );
	$check( 'P1 scanning a single-file plugin finds its string (' . ( $res->get_data()['data']['strings'] ?? '?' ) . ')', 200 === $res->get_status() && 1 === (int) ( $res->get_data()['data']['strings'] ?? 0 ) && 1 === (int) ( $res->get_data()['data']['files'] ?? 0 ) );
	$res = $rest( 'POST', '/strings/packages/tmp-dir-review/scan', [ 'slug' => 'tmp-dir-review' ] );
	$check( 'P1 scanning a directory plugin finds nested string', 200 === $res->get_status() && 1 === (int) ( $res->get_data()['data']['strings'] ?? 0 ) );
	$res = $rest( 'POST', '/strings/packages/tmp-single-review/audit', [ 'slug' => 'tmp-single-review' ], [ 'offset' => 0 ] );
	$check( 'P1 audit of a single-file plugin runs (' . $res->get_status() . ')', 200 === $res->get_status() && ! empty( $res->get_data()['data']['done'] ) );

	// ---------- X1: remote lookups are scoped and can be switched off ----------
	$http = [];
	$spy  = function ( $pre, $args, $url ) use ( &$http ) {
		$http[] = $url;
		return [ 'headers' => [], 'body' => '', 'response' => [ 'code' => 404, 'message' => 'Not Found' ], 'cookies' => [], 'filename' => null ];
	};
	add_filter( 'pre_http_request', $spy, 10, 3 );
	$wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE option_name LIKE %s OR option_name LIKE %s', $wpdb->options, '\_transient\_gemml\_wporg\_hosted\_%', '\_transient\_timeout\_gemml\_wporg\_hosted\_%' ) );
	$res = $rest( 'POST', '/strings/packages/tmp-single-review/audit', [ 'slug' => 'tmp-single-review' ], [ 'offset' => 0 ] );
	$check( 'X1 audit (package resolve) makes no remote request (' . count( $http ) . ')', 200 === $res->get_status() && 0 === count( $http ) );
	$res = $rest( 'GET', '/strings/packages', [ 'per_page' => 2, 'page' => 1 ] );
	$check( 'X1 package list only looks up the rows on the page (' . count( $http ) . ' requests, ' . count( $res->get_data()['data'] ?? [] ) . ' rows)', 200 === $res->get_status() && count( $http ) <= 2 && count( $http ) === count( $res->get_data()['data'] ?? [] ) );
	foreach ( $http as $u ) {
		$check( 'X1 request goes only to api.wordpress.org: ' . wp_parse_url( $u, PHP_URL_HOST ), 'api.wordpress.org' === wp_parse_url( $u, PHP_URL_HOST ) );
	}
	$http = [];
	$wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE option_name LIKE %s OR option_name LIKE %s', $wpdb->options, '\_transient\_gemml\_wporg\_hosted\_%', '\_transient\_timeout\_gemml\_wporg\_hosted\_%' ) );
	add_filter( 'gemml_wporg_lookup_enabled', '__return_false' );
	$res = $rest( 'GET', '/strings/packages', [ 'per_page' => 5, 'page' => 1 ] );
	remove_filter( 'gemml_wporg_lookup_enabled', '__return_false' );
	$check( 'X1 opt-out filter: package list works with zero remote requests', 200 === $res->get_status() && 0 === count( $http ) );
	remove_filter( 'pre_http_request', $spy, 10 );

	// ---------- E1: PO/MO export ----------
	$single_id = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT string_id FROM %i WHERE source = %s AND domain = %s', \GemMultilingual\Helper::table( 'strings' ), 'ZZSINGLE hello', 'tmp-single-dom' ) );
	StringTranslator::save_translation( $single_id, 'es', 'ZZSINGLE hola', 'translated' );
	$po = $lang_dir . 'tmp-single-dom-es_ES.po';
	$mo = $lang_dir . 'tmp-single-dom-es_ES.mo';
	array_push( $files, $po, $mo, $po . '.gemml-backup', $mo . '.gemml-backup' );
	file_put_contents( $po, "# foreign pack\nmsgid \"\"\nmsgstr \"\"\n\"Language: es_ES\\n\"\n" );
	file_put_contents( $mo, 'FOREIGN-MO' );
	$res = $rest( 'POST', '/strings/packages/tmp-single-review/es/export', [ 'slug' => 'tmp-single-review', 'lang' => 'es' ], [] );
	$check( 'E1 export succeeds (' . $res->get_status() . ')', 200 === $res->get_status() );
	$mo_ok = false;
	if ( class_exists( 'WP_Translation_File', false ) && is_file( $mo ) ) {
		$f     = \WP_Translation_File::create( $mo );
		$mo_ok = $f && 'ZZSINGLE hola' === (string) ( $f->entries()['ZZSINGLE hello'] ?? '' );
	}
	$check( 'E1 exported .mo parses and holds the translation', $mo_ok );
	$check( 'E1 exported .po holds msgid/msgstr and generator header', false !== strpos( (string) file_get_contents( $po ), 'msgstr "ZZSINGLE hola"' ) && false !== strpos( (string) file_get_contents( $po ), 'X-Generator: GemMultilingual' ) );
	$check( 'E1 foreign pack backed up before replacement', 'FOREIGN-MO' === (string) @file_get_contents( $mo . '.gemml-backup' ) && false !== strpos( (string) @file_get_contents( $po . '.gemml-backup' ), 'foreign pack' ) );
	$check( 'E1 no temp files left behind', array() === glob( $lang_dir . '.*.tmp' ) );
	$res = $rest( 'POST', '/strings/packages/tmp-single-review/es/export', [ 'slug' => 'tmp-single-review', 'lang' => 'es' ], [] );
	$check( 'E1 second export (our own pack) does not re-backup over the first', 'FOREIGN-MO' === (string) @file_get_contents( $mo . '.gemml-backup' ) );

	// Export must not overwrite another package's language files.
	$twin = WP_PLUGIN_DIR . '/tmp-twin-review.php';
	file_put_contents( $twin, "<?php\n/*\nPlugin Name: Tmp Twin Review\nText Domain: tmp-single-dom\n*/\n" );
	$files[] = $twin;
	wp_clean_plugins_cache( false );
	$mo_before = (string) file_get_contents( $mo );
	$res       = $rest( 'POST', '/strings/packages/tmp-single-review/es/export', [ 'slug' => 'tmp-single-review', 'lang' => 'es' ], [] );
	$check( 'E1 export refused when another plugin shares the text domain (' . $res->get_status() . ')', 409 === $res->get_status() && 'gemml_domain_conflict' === ( $res->get_data()['code'] ?? '' ) && $mo_before === (string) file_get_contents( $mo ) );
	wp_delete_file( $twin );
	wp_clean_plugins_cache( false );

	// ---------- E2: write_file guards (path traversal, symlinks, bad names) ----------
	$outside = trailingslashit( WP_CONTENT_DIR ) . 'tmp-review-outside.mo';
	array_push( $files, $outside );
	$check( 'E2 write outside languages/plugins refused', false === PackGenerator::write_file( $outside, 'x' ) && ! file_exists( $outside ) );
	$trav = $lang_dir . '../tmp-review-trav.mo';
	array_push( $files, trailingslashit( WP_LANG_DIR ) . 'tmp-review-trav.mo' );
	$check( 'E2 ../ traversal refused', false === PackGenerator::write_file( $trav, 'x' ) && ! file_exists( trailingslashit( WP_LANG_DIR ) . 'tmp-review-trav.mo' ) );
	$check( 'E2 sub-directory destination refused', false === PackGenerator::write_file( $lang_dir . 'sub/dir.mo', 'x' ) );
	$check( 'E2 bad extension refused', false === PackGenerator::write_file( $lang_dir . 'evil.php', 'x' ) && ! file_exists( $lang_dir . 'evil.php' ) );
	$check( 'E2 hidden/odd file name refused', false === PackGenerator::write_file( $lang_dir . '.htaccess', 'x' ) );
	$check( 'E2 non-existent directory refused', false === PackGenerator::write_file( '/nonexistent-dir-xyz/a.mo', 'x' ) );
	$victim = trailingslashit( WP_CONTENT_DIR ) . 'tmp-review-victim.txt';
	file_put_contents( $victim, 'KEEP' );
	$link = $lang_dir . 'tmp-review-link.mo';
	array_push( $files, $victim, $link );
	@symlink( $victim, $link );
	$check( 'E2 existing symlink at destination refused, target untouched', is_link( $link ) && false === PackGenerator::write_file( $link, 'OVERWRITTEN' ) && 'KEEP' === file_get_contents( $victim ) );
	$check( 'E2 MoWriter uses the same guard', false === MoWriter::write( [ [ 'msgid' => 'a', 'msgstr' => 'b' ] ], $outside ) && ! file_exists( $outside ) );
	$check( 'E2 unsafe locale/domain rejected by generate()', is_wp_error( PackGenerator::generate( 'es', '../../x' ) ) && is_wp_error( PackGenerator::generate( 'es', 'es_ES', [ 'domain' => '../x' ] ) ) );

	// ---------- E3: write failure is handled, nothing half-written ----------
	chmod( $lang_dir, 0555 );
	clearstatcache();
	$mo_before = (string) file_get_contents( $mo );
	$res       = $rest( 'POST', '/strings/packages/tmp-single-review/es/export', [ 'slug' => 'tmp-single-review', 'lang' => 'es' ], [] );
	chmod( $lang_dir, 0755 );
	$check( 'E3 read-only folder: graceful error, no fatal (' . $res->get_status() . ' ' . ( $res->get_data()['code'] ?? '' ) . ')', 'gemml_write_failed' === ( $res->get_data()['code'] ?? '' ) && $mo_before === (string) file_get_contents( $mo ) );

	// ---------- M1: MO importer without a core include ----------
	$imp_mo = $lang_dir . 'tmp-imp-dom-es_ES.mo';
	$files[] = $imp_mo;
	MoWriter::write( [
		[ 'msgid' => 'ZZIMP one', 'msgstr' => 'uno', 'context' => '' ],
		[ 'msgid' => 'ZZIMP two', 'msgstr' => 'dos', 'context' => 'ctx' ],
	], $imp_mo );
	$r = WporgImporter::import_for_package( 'tmp-imp-dom', [ 'es_ES' ], [ 'es' ] );
	$check( 'M1 importer reads a .mo (imported ' . $r['imported'] . ')', 2 === $r['imported'] );
	$imp_id = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT string_id FROM %i WHERE source = %s AND domain = %s AND context = %s', \GemMultilingual\Helper::table( 'strings' ), 'ZZIMP two', 'tmp-imp-dom', 'ctx' ) );
	$check( 'M1 context and status preserved', $imp_id && StringTranslator::has_translation( $imp_id, 'es' ) );
	$r = WporgImporter::import_for_package( 'tmp-imp-dom', [ 'es_ES' ], [ 'es' ] );
	$check( 'M1 re-import does not clobber existing rows', 0 === $r['imported'] );
	$r = WporgImporter::import_for_package( '../../etc/x', [ 'es_ES' ], [ 'es' ] );
	$check( 'M1 traversal in domain rejected', 0 === $r['imported'] );
	$check( 'M1 importer source no longer includes core files', false === strpos( (string) file_get_contents( GEMML_ROOT_DIR_PATH . 'includes/i18n/wporg-importer.php' ), "require_once ABSPATH" ) );

	// ---------- A1: activation helper ----------
	delete_option( 'gemml_required_rewrite_flush' );
	\GemMultilingual\Helper::flush_rewrite_rules();
	$check( 'A1 Helper::flush_rewrite_rules() no longer fatals; flag set', 'yes' === get_option( 'gemml_required_rewrite_flush' ) );
	( new \GemMultilingual\Database() )->maybe_flush_rewrite_rules();
	$check( 'A1 deferred flush consumes the flag', 'no' === get_option( 'gemml_required_rewrite_flush' ) );
} catch ( \Throwable $e ) {
	$results[] = [ 'EXCEPTION ' . $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine(), false ];
} finally {
	@chmod( $lang_dir, 0755 );
	Context::set( 'en' );
	wp_set_current_user( 0 );
	global $wpdb;
	foreach ( array_unique( $posts ) as $pid ) {
		if ( $pid ) {
			foreach ( [ 'es', 'fr' ] as $l ) {
				TranslationLoader::delete_translation( $pid, $l );
			}
			wp_delete_post( $pid, true );
		}
	}
	foreach ( [ 'ZZ%', 'tmp-%' ] as $like ) {
		$ids = $wpdb->get_col( $wpdb->prepare( 'SELECT string_id FROM %i WHERE source LIKE %s OR domain LIKE %s', \GemMultilingual\Helper::table( 'strings' ), $like, $like ) );
		foreach ( $ids as $sid_ ) {
			$wpdb->delete( \GemMultilingual\Helper::table( 'string_translations' ), [ 'string_id' => $sid_ ] );
			$wpdb->delete( \GemMultilingual\Helper::table( 'strings' ), [ 'string_id' => $sid_ ] );
		}
	}
	foreach ( array_unique( $files ) as $f ) {
		if ( is_link( $f ) || file_exists( $f ) ) {
			wp_delete_file( $f );
		}
	}
	foreach ( $dirs as $d ) {
		if ( is_dir( $d ) ) {
			rmdir( $d ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_rmdir
		}
	}
	wp_clean_plugins_cache( false );
	delete_option( 'gemml_audit_tmp-single-review' );
	delete_option( 'gemml_audit_summaries' );
	require_once ABSPATH . 'wp-admin/includes/user.php';
	foreach ( $users as $uid ) {
		wp_delete_user( $uid );
	}
	foreach ( $roles as $role ) {
		remove_role( $role );
	}
	foreach ( $created as $code ) {
		$reg->delete( $code );
	}
	Context::flush();
}

$fail = 0;
foreach ( $results as $r ) {
	echo ( $r[1] ? 'PASS  ' : 'FAIL  ' ) . $r[0] . "\n";
	if ( ! $r[1] ) {
		$fail++;
	}
}
echo "\n" . count( $results ) . " checks, $fail failed\n";
