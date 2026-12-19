import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { __ } from '@wordpress/i18n';

import SidebarLayout, { SidebarNav, Panel } from '../../components/SidebarLayout';
import TopbarActions from '../../components/TopbarActions';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import { Field, TextInput } from '../../components/Input';
import { Select } from '../../components/ui/Select';
import { SettingRow } from '../../components/Switch';
import { PageSkeleton } from '../../components/Skeleton';
import { useSettings, useSaveSettings } from '../../hooks/useSettings';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';
import License, { sdk as licenseSdk } from '../../components/License';

// ---------------------------------------------------------------------------
// Inline flag-emoji helper (mirrors the PHP version).
// ---------------------------------------------------------------------------
function flagEmoji(code) {
	const lower = (code || '').toLowerCase();
	const langToRegion = {
		en: 'GB',
		es: 'ES',
		fr: 'FR',
		de: 'DE',
		it: 'IT',
		pt: 'PT',
		ru: 'RU',
		ja: 'JP',
		zh: 'CN',
		ar: 'SA',
		he: 'IL',
		hi: 'IN',
		bn: 'BD',
		ko: 'KR',
		tr: 'TR',
		nl: 'NL',
		pl: 'PL',
	};
	let region;
	if (lower.includes('-')) {
		region = lower.split('-').pop().toUpperCase();
	} else {
		region = (langToRegion[lower] || lower.toUpperCase()).toUpperCase();
	}
	if (region.length !== 2) return lower.toUpperCase();
	return (
		String.fromCodePoint(0x1f1e6 + region.charCodeAt(0) - 65) +
		String.fromCodePoint(0x1f1e6 + region.charCodeAt(1) - 65)
	);
}

// ---------------------------------------------------------------------------
// Live switcher preview — no server round-trip needed.
// ---------------------------------------------------------------------------
function SwitcherPreview({ values, languages }) {
	const langs = (languages || []).filter((l) => l.active);
	if (langs.length === 0) {
		return (
			<p className="gemml-text-xs gemml-text-muted gemml-italic">
				{__('Add at least one active language to see the preview.', 'gem-multilingual')}
			</p>
		);
	}

	const items = langs
		.filter((l) => !(values.switcher_hide_current && l.is_default))
		.map((l) => {
			const parts = [];
			if (values.switcher_show_flag) parts.push(flagEmoji(l.flag || l.code));
			if (values.switcher_show_name) parts.push(l.name);
			if (values.switcher_show_native && !values.switcher_show_name) parts.push(l.native_name);
			else if (values.switcher_show_native) parts.push(`(${l.native_name})`);
			if (values.switcher_show_code) parts.push(`(${l.code})`);
			return { label: parts.join(' ') || l.code, isDefault: l.is_default };
		});

	if (values.switcher_display === 'dropdown') {
		return (
			<div className="gemml-inline-block gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-text-sm">
				<div className="gemml-flex gemml-cursor-pointer gemml-items-center gemml-gap-1 gemml-px-3 gemml-py-2 gemml-font-medium">
					{items.find((i) => i.isDefault)?.label || items[0]?.label}
					<span className="gemml-text-xs gemml-text-muted">▾</span>
				</div>
				<ul className="gemml-m-0 gemml-list-none gemml-border-t gemml-border-line gemml-p-0">
					{items.map((item, i) => (
						<li
							key={i}
							className={`gemml-px-3 gemml-py-1.5 gemml-text-sm ${
								item.isDefault ? 'gemml-font-semibold' : 'gemml-text-label'
							}`}
						>
							{item.label}
						</li>
					))}
				</ul>
			</div>
		);
	}

	return (
		<ul className="gemml-m-0 gemml-flex gemml-list-none gemml-flex-wrap gemml-gap-3 gemml-p-0">
			{items.map((item, i) => (
				<li
					key={i}
					className={`gemml-text-sm ${
						item.isDefault
							? 'gemml-font-semibold gemml-text-primary'
							: 'gemml-text-label'
					}`}
				>
					{item.label}
				</li>
			))}
		</ul>
	);
}


/** Sidebar entries: one per settings screen. */
const TABS = () => [
	{
		key: 'general',
		icon: 'settings',
		label: __('General', 'gem-multilingual'),
		hint: __('Basic plugin settings', 'gem-multilingual'),
		description: __('General preferences for how GemMultilingual behaves.', 'gem-multilingual'),
	},
	{
		key: 'switcher',
		icon: 'globe',
		label: __('Language switcher', 'gem-multilingual'),
		hint: __('Appearance and defaults', 'gem-multilingual'),
		description: __('Defaults for the shortcode, widget and block, with a live preview.', 'gem-multilingual'),
	},
	{
		key: 'footer',
		icon: 'panel',
		label: __('Footer switcher', 'gem-multilingual'),
		hint: __('Bottom-of-page switcher', 'gem-multilingual'),
		description: __('Appearance of the footer switcher and the [gem_multilingual_language_selector_footer] shortcode.', 'gem-multilingual'),
	},
	{
		key: 'shortcodes',
		icon: 'clipboard',
		label: __('Shortcodes', 'gem-multilingual'),
		hint: __('Paste-ready snippets', 'gem-multilingual'),
		description: __('Every shortcode GemMultilingual provides, with its attributes and an example.', 'gem-multilingual'),
	},
	{
		key: 'floating',
		icon: 'panel',
		label: __('Floating switcher', 'gem-multilingual'),
		hint: __('Button on every page', 'gem-multilingual'),
		description: __('A fixed language button shown on every frontend page.', 'gem-multilingual'),
	},
	{
		key: 'geo',
		icon: 'swap',
		label: __('Country detection', 'gem-multilingual'),
		hint: __('Variants by location', 'gem-multilingual'),
		description: __('Pick country variants and the default language by visitor location.', 'gem-multilingual'),
	},
	{
		key: 'advanced',
		icon: 'database',
		label: __('Advanced', 'gem-multilingual'),
		hint: __('Performance and data', 'gem-multilingual'),
		description: __('Caching, diagnostics and what happens to your data on uninstall.', 'gem-multilingual'),
	},
	// Only present when GemMultilingual Pro has registered its licensing client.
	...(licenseSdk
		? [
				{
					key: 'license',
					icon: 'settings',
					label: __('License', 'gem-multilingual'),
					hint: __('Activation and updates', 'gem-multilingual'),
					description: __('Activate GemMultilingual Pro, check for updates and manage versions.', 'gem-multilingual'),
				},
		  ]
		: []),
];

/** Every shortcode the plugin registers. Keep in sync with includes/frontend/*.php. */
const SHORTCODES = () => [
	{
		tag: 'gem_multilingual_language_selector_widget',
		example: '[gem_multilingual_language_selector_widget]',
		description: __(
			'A drop-down language switcher. Takes no attributes. PHP: do_action( \'gem_multilingual_add_language_selector\' ).',
			'gem-multilingual'
		),
		attrs: '',
	},
	{
		tag: 'gem_multilingual_language_selector_footer',
		example: '[gem_multilingual_language_selector_footer]',
		description: __(
			'A horizontal language switcher that follows the Footer switcher tab. Works even when "Show in footer" is off. Takes no attributes. PHP: do_action( \'gem_multilingual_footer_language_selector\' ).',
			'gem-multilingual'
		),
		attrs: '',
	},
	{
		tag: 'gem_multilingual_language_form_field',
		example: '[gem_multilingual_language_form_field]',
		description: __(
			'Put inside a custom search form so results come back in the visitor’s language. Takes no attributes. PHP: do_action( \'gem_multilingual_add_language_form_field\' ).',
			'gem-multilingual'
		),
		attrs: '',
	},
	{
		tag: 'gem_multilingual_string',
		example: '[gem_multilingual_string context="my-domain" name="my-name"]My string[/gem_multilingual_string]',
		description: __(
			'Registers a fixed piece of text so it can be translated under Strings (Advanced flat view). The string appears there once a page showing it has been visited. Also available as [gem-multilingual-string].',
			'gem-multilingual'
		),
		/* translators: "context" and "name" are shortcode attributes, keep them in English. */
		attrs: __('context (the string domain), name (the string name)', 'gem-multilingual'),
	},
	{
		tag: 'gem_multilingual_language_switcher',
		example: '[gem_multilingual_language_switcher type="footer" flags=1 native=1 translated=1]',
		description: __(
			'The customisable switcher. Use type to pick which settings it follows.',
			'gem-multilingual'
		),
		/* translators: keep the attribute names and their values in English. */
		attrs: __('type (custom | footer | widget | post_translations, default custom), flags, link_current, native, translated, template (inline | dropdown)', 'gem-multilingual'),
	},
];

/** A non-switch row (field, preview, code sample) with the same rhythm as the switch rows. */
function Block({ children }) {
	return <div className="gemml-py-4">{children}</div>;
}

export default function SettingsPage() {
	const settings = useSettings();
	const languages = useLanguages();
	const save = useSaveSettings();
	const [params, setParams] = useSearchParams();
	const tabs = TABS();
	const tab = tabs.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'general';
	const current = tabs.find((t) => t.key === tab);
	const [values, setValues] = useState(null);
	const [toast, setToast] = useState(null);

	useEffect(() => {
		if (settings.data && !values) setValues(settings.data);
	}, [settings.data, values]);

	if (settings.isLoading || !values) return <PageSkeleton />;

	const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));

	const submit = async () => {
		try {
			await save.mutateAsync(values);
			setToast({ tone: 'success', message: __('Settings saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			{tab !== 'license' && (
				<TopbarActions>
					<Button onClick={submit} loading={save.isPending}>
						{__('Save settings', 'gem-multilingual')}
					</Button>
				</TopbarActions>
			)}

			<SidebarLayout nav={<SidebarNav items={tabs} active={tab} onSelect={(key) => setParams({ tab: key })} />}>
				<Panel divided title={current.label} description={current.description}>
					{tab === 'general' && (
						<>
							<SettingRow
								label={__('Auto-redirect first visit by browser language', 'gem-multilingual')}
								description={__(
									'Matches Accept-Language against active languages; 302s once and remembers the choice in a cookie.',
									'gem-multilingual'
								)}
								checked={!!values.auto_redirect_browser_lang}
								onChange={(v) => set('auto_redirect_browser_lang', v)}
							/>
							<SettingRow
								label={__('Translate transactional emails per recipient', 'gem-multilingual')}
								description={__(
									"Switches WP locale for the duration of each wp_mail() call to match the recipient's GemMultilingual preferred language.",
									'gem-multilingual'
								)}
								checked={!!values.translate_emails}
								onChange={(v) => set('translate_emails', v)}
							/>
							<SettingRow
								label={__('Show switcher for default language', 'gem-multilingual')}
								checked={!!values.show_switcher_for_default}
								onChange={(v) => set('show_switcher_for_default', v)}
							/>
							<Block>
								<Field label={__('URL strategy', 'gem-multilingual')}>
									<Select value={values.url_strategy} onChange={(e) => set('url_strategy', e.target.value)} disabled>
										<option value="subdirectory">{__('Subdirectory (/es/, /fr/)', 'gem-multilingual')}</option>
									</Select>
								</Field>
								<p className="gemml-mb-0 gemml-mt-3 gemml-text-xs gemml-text-muted">
									{__(
										'Subdirectory URLs cache cleanly with page-cache plugins. Subdomain and per-domain modes are planned for v2.',
										'gem-multilingual'
									)}
								</p>
							</Block>
						</>
					)}

					{tab === 'switcher' && (
						<>
							<Block>
								<Field label={__('Display style', 'gem-multilingual')}>
									<Select
										value={values.switcher_display ?? 'inline'}
										onChange={(e) => set('switcher_display', e.target.value)}
									>
										<option value="inline">{__('Inline list', 'gem-multilingual')}</option>
										<option value="dropdown">{__('Dropdown', 'gem-multilingual')}</option>
									</Select>
								</Field>
							</Block>
							<SettingRow
								label={__('Show flag emoji', 'gem-multilingual')}
								checked={values.switcher_show_flag !== false}
								onChange={(v) => set('switcher_show_flag', v)}
							/>
							<SettingRow
								label={__('Show language name (English)', 'gem-multilingual')}
								checked={values.switcher_show_name !== false}
								onChange={(v) => set('switcher_show_name', v)}
							/>
							<SettingRow
								label={__('Show native name', 'gem-multilingual')}
								checked={!!values.switcher_show_native}
								onChange={(v) => set('switcher_show_native', v)}
							/>
							<SettingRow
								label={__('Show language code (en, fr…)', 'gem-multilingual')}
								checked={!!values.switcher_show_code}
								onChange={(v) => set('switcher_show_code', v)}
							/>
							<SettingRow
								label={__('Hide current language from the list', 'gem-multilingual')}
								checked={!!values.switcher_hide_current}
								onChange={(v) => set('switcher_hide_current', v)}
							/>
							<SettingRow
								label={__('Show switcher even when only one language is active', 'gem-multilingual')}
								description={__(
									'These are the defaults for the shortcode, widget, and block. Each instance can override them via its own settings.',
									'gem-multilingual'
								)}
								checked={!!values.switcher_show_if_single}
								onChange={(v) => set('switcher_show_if_single', v)}
							/>
							<Block>
								<p className="gemml-mb-2 gemml-mt-0 gemml-text-sm gemml-font-semibold gemml-text-ink">
									{__('Live preview', 'gem-multilingual')}
								</p>
								<p className="gemml-mb-3 gemml-mt-0 gemml-text-xs gemml-text-muted">
									{__(
										'Shows how the switcher looks with the current settings. The bold item is the default language.',
										'gem-multilingual'
									)}
								</p>
								<div className="gemml-rounded-md gemml-border gemml-border-line gemml-bg-body gemml-p-4">
									<SwitcherPreview values={values} languages={languages.data} />
								</div>
								<p className="gemml-mb-1 gemml-mt-5 gemml-text-xs gemml-font-semibold gemml-text-label">
									{__('Shortcode', 'gem-multilingual')}
								</p>
								<code className="gemml-block gemml-select-all gemml-rounded gemml-bg-body gemml-px-3 gemml-py-2 gemml-text-xs gemml-text-ink">
									{'[gem_multilingual_language_switcher]'}
								</code>
								<p className="gemml-mb-0 gemml-mt-2 gemml-text-xs gemml-text-muted">
									{__(
										'Paste anywhere in a post, page, or text widget. Accepts display, show_flag, show_name, show_native, show_code, hide_current attributes to override the defaults above.',
										'gem-multilingual'
									)}
								</p>
							</Block>
						</>
					)}

					{tab === 'footer' && (
						<>
							<SettingRow
								label={__('Show language switcher in footer', 'gem-multilingual')}
								description={__(
									'Adds the switcher at the bottom of every page. The shortcode and PHP action work even when this is off.',
									'gem-multilingual'
								)}
								checked={!!values.footer_switcher_enabled}
								onChange={(v) => set('footer_switcher_enabled', v)}
							/>
							<Block>
								<Field label={__('Display style', 'gem-multilingual')}>
									<Select
										value={values.footer_switcher_display ?? 'inline'}
										onChange={(e) => set('footer_switcher_display', e.target.value)}
									>
										<option value="inline">{__('Inline list', 'gem-multilingual')}</option>
										<option value="dropdown">{__('Dropdown', 'gem-multilingual')}</option>
									</Select>
								</Field>
							</Block>
							<SettingRow
								label={__('Show flag emoji', 'gem-multilingual')}
								checked={values.footer_switcher_show_flag !== false}
								onChange={(v) => set('footer_switcher_show_flag', v)}
							/>
							<SettingRow
								label={__('Show language name (English)', 'gem-multilingual')}
								checked={values.footer_switcher_show_name !== false}
								onChange={(v) => set('footer_switcher_show_name', v)}
							/>
							<SettingRow
								label={__('Show native name', 'gem-multilingual')}
								checked={!!values.footer_switcher_show_native}
								onChange={(v) => set('footer_switcher_show_native', v)}
							/>
							<SettingRow
								label={__('Show language code (en, fr…)', 'gem-multilingual')}
								checked={!!values.footer_switcher_show_code}
								onChange={(v) => set('footer_switcher_show_code', v)}
							/>
							<SettingRow
								label={__('Hide current language from the list', 'gem-multilingual')}
								checked={!!values.footer_switcher_hide_current}
								onChange={(v) => set('footer_switcher_hide_current', v)}
							/>
						</>
					)}

					{tab === 'shortcodes' &&
							SHORTCODES().map((sc) => (
								<Block key={sc.tag}>
									<p className="gemml-mb-1 gemml-mt-0 gemml-text-sm gemml-font-semibold gemml-text-ink">
										{`[${sc.tag}]`}
									</p>
									<p className="gemml-mb-2 gemml-mt-0 gemml-text-xs gemml-text-muted">{sc.description}</p>
									<code className="gemml-block gemml-select-all gemml-rounded gemml-bg-body gemml-px-3 gemml-py-2 gemml-text-xs gemml-text-ink">
										{sc.example}
									</code>
									{sc.attrs && (
										<p className="gemml-mb-0 gemml-mt-2 gemml-text-xs gemml-text-muted">
											{__('Attributes:', 'gem-multilingual')} {sc.attrs}
										</p>
									)}
								</Block>
							))}

						{tab === 'floating' && (
						<>
							<SettingRow
								label={__('Show floating switcher on every page', 'gem-multilingual')}
								description={__(
									'Injects a fixed-position language button on every frontend page — no shortcode or theme edits needed. Visible to all visitors including logged-out users.',
									'gem-multilingual'
								)}
								checked={!!values.float_switcher_enabled}
								onChange={(v) => set('float_switcher_enabled', v)}
							/>
							{!!values.float_switcher_enabled && (
								<Block>
									<Field label={__('Position', 'gem-multilingual')}>
										<Select
											value={values.float_switcher_position ?? 'bottom-right'}
											onChange={(e) => set('float_switcher_position', e.target.value)}
										>
											<option value="bottom-right">{__('Bottom right', 'gem-multilingual')}</option>
											<option value="bottom-left">{__('Bottom left', 'gem-multilingual')}</option>
											<option value="top-right">{__('Top right', 'gem-multilingual')}</option>
											<option value="top-left">{__('Top left', 'gem-multilingual')}</option>
										</Select>
									</Field>
								</Block>
							)}
						</>
					)}

					{tab === 'geo' && (
						<>
							<SettingRow
								label={__('Detect visitor country', 'gem-multilingual')}
								description={__(
									"When enabled, the visitor's country is detected once per session and used to pick country-specific page variants and (optionally) the default language.",
									'gem-multilingual'
								)}
								checked={!!values.geo_enabled}
								onChange={(v) => set('geo_enabled', v)}
							/>
							{!!values.geo_enabled && (
								<>
									<Block>
										<Field
											label={__('Detection source priority', 'gem-multilingual')}
											hint={__(
												'First match wins. Comma-separated, in order. Options: cf_header, maxmind, cookie.',
												'gem-multilingual'
											)}
										>
											<TextInput
												value={
													Array.isArray(values.geo_sources)
														? values.geo_sources.join(',')
														: String(values.geo_sources ?? '')
												}
												onChange={(e) =>
													set(
														'geo_sources',
														e.target.value
															.split(',')
															.map((s) => s.trim())
															.filter(Boolean)
													)
												}
											/>
										</Field>
									</Block>
									<Block>
										<Field
											label={__('MaxMind GeoLite2 DB path', 'gem-multilingual')}
											hint={__(
												'Absolute path on the server to GeoLite2-Country.mmdb. Leave empty to skip MaxMind.',
												'gem-multilingual'
											)}
										>
											<TextInput
												value={values.geo_maxmind_db_path || ''}
												onChange={(e) => set('geo_maxmind_db_path', e.target.value)}
											/>
										</Field>
									</Block>
									<SettingRow
										label={__('Trust proxy headers (Cloudflare / real-IP servers)', 'gem-multilingual')}
										description={__(
											"Turn on if the site is behind Cloudflare but the country is not detected: many servers rewrite the connecting address to the visitor's IP, so the Cloudflare country header is ignored. Only enable when the server cannot be reached directly, bypassing the proxy.",
											'gem-multilingual'
										)}
										checked={!!values.geo_trust_proxy_headers}
										onChange={(v) => set('geo_trust_proxy_headers', v)}
									/>
									<SettingRow
										label={__("Auto-redirect first visit to country's default language", 'gem-multilingual')}
										checked={!!values.geo_auto_redirect_country}
										onChange={(v) => set('geo_auto_redirect_country', v)}
									/>
									<SettingRow
										label={__('Show manual country picker banner when geo source has no match', 'gem-multilingual')}
										checked={!!values.geo_country_picker_banner}
										onChange={(v) => set('geo_country_picker_banner', v)}
									/>
									<Block>
										<Field
											label={__('Country cookie TTL (days)', 'gem-multilingual')}
											hint={__(
												"How long to remember the detected country in the visitor's browser.",
												'gem-multilingual'
											)}
										>
											<TextInput
												type="number"
												value={values.geo_cookie_ttl_days ?? 90}
												onChange={(e) => set('geo_cookie_ttl_days', Number(e.target.value) || 0)}
											/>
										</Field>
									</Block>
								</>
							)}
						</>
					)}

					{tab === 'license' && <License />}

					{tab === 'advanced' && (
						<>
							<SettingRow
								label={__('Use object cache (recommended)', 'gem-multilingual')}
								checked={!!values.object_cache_enabled}
								onChange={(v) => set('object_cache_enabled', v)}
							/>
							<SettingRow
								label={__('Enable debug log', 'gem-multilingual')}
								checked={!!values.debug_log_enabled}
								onChange={(v) => set('debug_log_enabled', v)}
							/>
							<SettingRow
								label={__('Delete all data on uninstall', 'gem-multilingual')}
								description={__(
									'When enabled, removing the plugin from WP admin drops all wp_gemml_* tables and clears GemMultilingual options.',
									'gem-multilingual'
								)}
								checked={!!values.remove_data_on_uninstall}
								onChange={(v) => set('remove_data_on_uninstall', v)}
							/>
						</>
					)}
				</Panel>
			</SidebarLayout>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
