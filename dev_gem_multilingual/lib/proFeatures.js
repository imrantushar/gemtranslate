import { __ } from '@wordpress/i18n';

/**
 * Marketing copy for each Pro feature flag (see gemml_feature_flags() in
 * includes/functions.php). Drives the full-page promo shown by <ProGate>.
 * `items` are the benefit cards: { icon (components/Icon name), title, desc }.
 */
export const UPGRADE_URL = 'https://gemtranslate.com/pro';

export function getProFeature(key) {
	const all = {
		seo_advanced: {
			title: __('Advanced multilingual SEO', 'gem-multilingual'),
			description: __(
				'Rank in every language. Translate titles, meta descriptions and social cards, with Yoast and Rank Math built in.',
				'gem-multilingual'
			),
			items: [
				{ icon: 'search', title: __('Translated meta', 'gem-multilingual'), desc: __('Per-language SEO titles, descriptions and Open Graph tags.', 'gem-multilingual') },
				{ icon: 'swap', title: __('Yoast & Rank Math bridges', 'gem-multilingual'), desc: __('Keep your SEO plugin and your translations in sync automatically.', 'gem-multilingual') },
				{ icon: 'globe', title: __('hreflang & sitemaps', 'gem-multilingual'), desc: __('Language alternates and per-language sitemap entries for search engines.', 'gem-multilingual') },
			],
		},
		translators: {
			title: __('Translator roles & contributor workflow', 'gem-multilingual'),
			description: __(
				'Bring in human translators with exactly the access they need, and track contributor work through completion.',
				'gem-multilingual'
			),
			items: [
				{ icon: 'users', title: __('Scoped access', 'gem-multilingual'), desc: __('Limit each translator to specific languages.', 'gem-multilingual') },
				{ icon: 'clipboard', title: __('Contributor work', 'gem-multilingual'), desc: __('Assign content, add notes and follow progress in one place.', 'gem-multilingual') },
				{ icon: 'check', title: __('Email notifications', 'gem-multilingual'), desc: __('Translators are notified when work is assigned or completed.', 'gem-multilingual') },
			],
		},
		import_export: {
			title: __('XLIFF & CSV import / export', 'gem-multilingual'),
			description: __(
				'Work with external translators and CAT tools. Export, translate offline, and import the result back.',
				'gem-multilingual'
			),
			items: [
				{ icon: 'upload', title: __('XLIFF 2.1', 'gem-multilingual'), desc: __('The standard exchange format for translation tools and agencies.', 'gem-multilingual') },
				{ icon: 'file', title: __('CSV', 'gem-multilingual'), desc: __('A simple spreadsheet route for strings and posts.', 'gem-multilingual') },
				{ icon: 'swap', title: __('Round-trip safe', 'gem-multilingual'), desc: __('Import matches rows back to their source content.', 'gem-multilingual') },
			],
		},
	};
	return all[key] || null;
}
