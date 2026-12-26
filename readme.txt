=== GemMultilingual ===
Contributors: kodezen, tusharimran
Tags: multilingual, translation, language switcher, i18n, woocommerce
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.2
License: GPLv3 or later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Fast, modern multilingual plugin for WordPress with a React admin, subdirectory language URLs and translations stored outside wp_posts.

== Description ==

GemMultilingual is a performance-minded multilingual plugin for WordPress with a fully React-based admin and a REST-driven architecture.

= Built to stay fast =

* Translations are stored in custom tables, not duplicated in `wp_posts`.
* Single-query preload per request, cached through the WordPress object cache.
* Default-language requests do zero extra work: filters short-circuit.
* Subdirectory URLs (`/es/`, `/fr/`) cache cleanly with page-cache plugins and CDNs.

= Languages and URLs =

* Language manager with default language, RTL support and one-click presets.
* Subdirectory URL routing without adding rewrite rules.
* Optional browser-language redirect that skips search-engine bots.
* hreflang and SEO-friendly markup.

= Content translation =

* Translate posts, pages and custom post types, including block-aware translation of Gutenberg content.
* Translate taxonomy terms, navigation menu items and theme/plugin strings.

= Language switcher =

* Available as a shortcode, a block and a classic widget.
* Optional floating switcher.

= Workflow and tools =

* Import from WPML, Polylang and TranslatePress.
* Download any plugin's or theme's translations as PO/MO files.
* Translator role with per-language access.

= For developers =

* WP-CLI commands.
* A documented REST API and hook set.

= GemMultilingual Pro =

GemMultilingual Pro is a separate add-on that adds automation, WooCommerce support, advanced SEO and team features.

== Installation ==

1. Upload the `gem-multilingual` folder to `/wp-content/plugins/`, or install it from the Plugins screen.
2. Activate the plugin through the 'Plugins' menu in WordPress.
3. Open GemMultilingual in the admin sidebar and add your languages.

== Frequently Asked Questions ==

= Does it duplicate my posts for every language? =

No. Translations live in their own tables and are applied on the fly, so your posts table stays small.

= Will it slow down my site? =

Requests in the default language skip all translation work. Other languages use a single cached lookup per request.

= Can I use it with a caching plugin? =

Yes. Each language has its own URL prefix, so page caches and CDNs store them separately.

= Is the admin source code available? =

Yes. See the "Source code" section below.

== Changelog ==

= 1.0.2 =
* Security: site totals are limited to administrators, translators only see progress for their assigned languages, and only users who may install languages can trigger a language pack download.
* Privacy: the WordPress.org plugin and theme lookup no longer includes your site URL.
* Change: PO/MO export is now a browser download. The plugin no longer writes language files on the server, and the `wp gemml pack` command was removed.
* Fix: saved translations of plural strings with context are now applied.

= 1.0.1 =
* Security: translators can only read and save strings, posts and menu items they are allowed to translate; draft, private and password-protected content is no longer exposed through the REST API.
* Security: translated titles, excerpts, body content, terms, menus, widgets and layout text are filtered again on output.
* Fix: activating the plugin no longer ends in a fatal error.
* Fix: single-file plugins are scanned from their own file, not the whole plugins folder.
* Fix: community translations are read through WordPress's own translation loader instead of including a core file.
* New: more visible block text can be translated (home and social link labels, read-more and pagination labels, post-terms prefix and suffix).

= 1.0.0 =
* Initial release: language registry, URL routing, post/term/menu/string translation, language switcher, REST API and React admin.

== Upgrade Notice ==

= 1.0.2 =
Security and privacy update. Recommended for all sites.

= 1.0.1 =
Security and stability update. Recommended for all sites.

= 1.0.0 =
Initial release.

== External services ==

GemMultilingual contacts one external service, WordPress.org (`api.wordpress.org` and `downloads.wordpress.org`), from the admin only.

= Plugin and theme lookup =

* What it is used for: on the Strings screen, to show whether a plugin or theme is hosted on WordPress.org, so the screen can link to its community translations on translate.wordpress.org.
* What is sent: the slug (folder name) of each plugin or theme listed on the page you are viewing, as part of the request URL, and the name and version of this plugin as the user agent. Your site URL and user or visitor data are not included. As with any web request, WordPress.org sees the IP address of your server. Results are cached for 24 hours, so a package is looked up at most once a day.
* When it is sent: only when an administrator opens the Strings screen or a package on it, or starts a scan or import for a package. Nothing is sent from the front end, on activation, or in the background.
* How to turn it off: return `false` from the `gemml_wporg_lookup_enabled` filter. The screens keep working without the lookup, but the WordPress.org links are not shown.

= WordPress language packs =

* What it is used for: when you switch your admin language from the admin bar and WordPress does not yet have the language files for it, the plugin asks WordPress to install them (the same installer the Settings and Profile screens use).
* What is sent: what WordPress itself sends for a language pack, including the requested locale, your WordPress version and your site URL (part of the WordPress user agent).
* When it is sent: only at that moment, and only for users allowed to install languages.

= Terms and privacy =

Both requests go to WordPress.org.

* Terms and policies: https://wordpress.org/about/ (we are not aware of separate terms of service for the WordPress.org API)
* Privacy policy: https://wordpress.org/about/privacy/

Community translations of plugins and themes are read from the language files already installed on your site (`wp-content/languages/plugins/`); the plugin does not download them.

== Source code ==

The full, human-readable source code of GemMultilingual is publicly available on GitHub: https://github.com/imrantushar/gemtranslate

The compiled admin app in `assets/build/` is built from the source in the `dev_gem_multilingual/` folder of that repository. To build it, run `npm install` followed by `npm run build` (uses @wordpress/scripts, Tailwind and webpack; see `package.json`).
