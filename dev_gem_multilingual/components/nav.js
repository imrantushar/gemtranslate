import { __ } from '@wordpress/i18n';

import { usePostTypes } from '../hooks/usePostTypes';
import { canManage } from '../lib/currentUser';

/**
 * Navigation model shared by the header menu and the wp-admin submenu sync.
 * `children` names a key of useSubmenus(); `pro` is a feature flag that shows
 * a PRO badge while locked.
 */
const MANAGER_NAV = [
	{ to: '/dashboard', label: () => __('Dashboard', 'gem-multilingual'), icon: 'dashboard' },
	{ to: '/languages', label: () => __('Languages', 'gem-multilingual'), icon: 'globe' },
	{ to: '/posts', label: () => __('Posts & Pages', 'gem-multilingual'), icon: 'file', children: 'postTypes' },
	{ to: '/terms', label: () => __('Taxonomies', 'gem-multilingual'), icon: 'tag', children: 'taxonomies' },
	{ to: '/strings', label: () => __('Strings', 'gem-multilingual'), icon: 'type' },
	{ to: '/menus', label: () => __('Menus', 'gem-multilingual'), icon: 'menu' },
	{ to: '/patterns', label: () => __('Patterns', 'gem-multilingual'), icon: 'panel', children: 'patterns' },
	{
		to: '/translators',
		label: () => __('Translators', 'gem-multilingual'),
		icon: 'users',
		pro: 'translators',
		children: 'translators',
	},
	{
		to: '/tools',
		match: ['/tools', '/migration', '/io'],
		label: () => __('Tools', 'gem-multilingual'),
		icon: 'swap',
		children: 'tools',
	},
	{ to: '/settings', label: () => __('Settings', 'gem-multilingual'), icon: 'settings', children: 'settings' },
];

// Translators only get their assigned work, not the site-wide admin screens.
const TRANSLATOR_NAV = [
	{ to: '/assignments', label: () => __('My assignments', 'gem-multilingual'), icon: 'clipboard', badge: 'assignments' },
];

export const NAV = canManage ? MANAGER_NAV : TRANSLATOR_NAV;

/** True when `pathname` belongs to a nav item (its own route or any grouped route). */
export const navMatches = (item, pathname) =>
	(item.match || [item.to]).some((to) => pathname === to || pathname.startsWith(`${to}/`));

// One-line hints shown under each entry in the sidebar layouts.
const POST_TYPE_HINTS = () => ({
	post: __('Blog posts', 'gem-multilingual'),
	page: __('Static pages', 'gem-multilingual'),
	product: __('Shop products', 'gem-multilingual'),
});
const TAXONOMY_HINTS = () => ({
	category: __('Group your posts', 'gem-multilingual'),
	post_tag: __('Label your posts', 'gem-multilingual'),
	product_cat: __('Group your products', 'gem-multilingual'),
	product_tag: __('Label your products', 'gem-multilingual'),
});

// Submenu entries for the expandable items. Post types come from the API;
// taxonomies are fixed, with the WooCommerce ones shown only when "product"
// is a registered type.
export function useSubmenus() {
	const postTypes = usePostTypes();
	const types = postTypes.data || [];

	const posts = (
		types.length
			? types.map((t) => ({ key: t.name, label: t.label }))
			: [
					{ key: 'post', label: __('Posts', 'gem-multilingual') },
					{ key: 'page', label: __('Pages', 'gem-multilingual') },
				]
	).map((c) => ({ ...c, to: `/posts?type=${c.key}`, param: 'type', isDefault: c.key === 'post', icon: 'file', hint: POST_TYPE_HINTS()[c.key] || __('Translate content', 'gem-multilingual') }));

	const taxonomies = [
		{ key: 'category', label: __('Categories', 'gem-multilingual') },
		{ key: 'post_tag', label: __('Tags', 'gem-multilingual') },
		...(types.some((t) => t.name === 'product')
			? [
					{ key: 'product_cat', label: __('Product categories', 'gem-multilingual') },
					{ key: 'product_tag', label: __('Product tags', 'gem-multilingual') },
				]
			: []),
	].map((c) => ({ ...c, to: `/terms?tax=${c.key}`, param: 'tax', isDefault: c.key === 'category', icon: 'tag', hint: TAXONOMY_HINTS()[c.key] || __('Translate terms', 'gem-multilingual') }));

	// Block themes translate template parts; classic themes keep their header /
	// footer text in widgets and the Customizer instead.
	const patterns = (
		window.gemml?.isClassic
			? [
					{ key: 'widget', label: __('Widgets', 'gem-multilingual'), hint: __('Header & footer widgets', 'gem-multilingual'), icon: 'panel' },
					{ key: 'customizer', label: __('Theme options', 'gem-multilingual'), hint: __('Site title, tagline, footer text', 'gem-multilingual'), icon: 'settings' },
				]
			: [
					{ key: 'template_part', label: __('Header & footer', 'gem-multilingual'), hint: __('Template parts', 'gem-multilingual'), icon: 'panel' },
					{ key: 'pattern', label: __('Patterns', 'gem-multilingual'), hint: __('Synced patterns', 'gem-multilingual'), icon: 'file' },
					{ key: 'navigation', label: __('Navigation', 'gem-multilingual'), hint: __('Menus built with blocks', 'gem-multilingual'), icon: 'menu' },
				]
	).map((c, i) => ({ ...c, to: `/patterns?type=${c.key}`, param: 'type', isDefault: i === 0 }));

	const settings = [
		{ key: 'general', label: __('General', 'gem-multilingual') },
		{ key: 'switcher', label: __('Language switcher', 'gem-multilingual') },
		{ key: 'geo', label: __('Country detection', 'gem-multilingual') },
		{ key: 'floating', label: __('Floating switcher', 'gem-multilingual') },
		{ key: 'advanced', label: __('Advanced', 'gem-multilingual') },
	].map((c) => ({ ...c, to: `/settings?tab=${c.key}`, param: 'tab', isDefault: c.key === 'general' }));

	const translators = [
		{ key: 'contributor', label: __('Contributor', 'gem-multilingual'), to: '/assignments', badge: 'assignments' },
	];

	const tools = [
		{ key: 'io', label: __('Import & Export', 'gem-multilingual'), to: '/io', pro: 'import_export' },
		{ key: 'migration', label: __('Migration', 'gem-multilingual'), to: '/migration' },
	];

	return { postTypes: posts, taxonomies, patterns, settings, translators, tools };
}

// Items shown directly in the header; everything else lives under "More".
export const MORE_PATHS = ['/translators', '/tools'];
