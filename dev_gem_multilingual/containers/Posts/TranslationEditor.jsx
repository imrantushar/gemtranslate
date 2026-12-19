import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import Toast from '../../components/Toast';
import { PageSkeleton } from '../../components/Skeleton';
import { usePostTranslations } from '../../hooks/usePosts';
import {
	usePostVariants,
	useCreateVariant,
	usePromoteToLayout,
	useDemoteToStrings,
} from '../../hooks/usePostFields';
import { formatErrorMessage } from '../../lib/format';
import SeoTab from './SeoTab';
import MetaTab from './MetaTab';
import FieldsTab from './FieldsTab';
import AdvancedEditor from './AdvancedEditor';
import BlockwiseEditor from './BlockwiseEditor';
import HistoryTab from './HistoryTab';
import ModeSwitcher from './ModeSwitcher';
import { hasFeature } from '../../hooks/useFeatures';

export default function TranslationEditor() {
	const { id } = useParams();
	const data = usePostTranslations(id);
	const promote = usePromoteToLayout();
	const demote = useDemoteToStrings();
	const createVariant = useCreateVariant();
	const [selectedLang, setSelectedLang] = useState('');
	const [country, setCountry] = useState('');
	const [tab, setTab] = useState('content');
	const [contentMode, setContentMode] = useState(null);
	const [toast, setToast] = useState(null);
	const variants = usePostVariants(id, selectedLang);

	// Mode for the selected (lang, country) row. Defaults to string_only for
	// new translations; reads from the row when it exists.
	const variantRow = (variants.data || []).find((v) => (v.country_code || '') === country) || null;
	const mode = variantRow?.translation_mode || 'string_only';

	useEffect(() => {
		if (!data.data) return;
		const langs = data.data.translations || [];
		if (langs.length === 0) return;
		setSelectedLang((current) => current || langs[0].language.code);
	}, [data.data]);

	if (data.isLoading)
		return <PageSkeleton />;
	if (data.error) return <p className="gemml-text-red-600">{formatErrorMessage(data.error)}</p>;
	if (!data.data) return null;

	const { post, translations, default_lang: defaultLang } = data.data;
	const targetLangs = translations || [];
	// Elementor pages have no useful post_content, so open block-wise by default.
	const activeContentMode = contentMode || (post.builder === 'elementor' ? 'blocks' : 'advanced');
	const targetRow = targetLangs.find((l) => l.language.code === selectedLang);

	const addCountry = async () => {
		// eslint-disable-next-line no-alert
		const next = (window.prompt(__('ISO 2-letter country code (e.g. MX)', 'gem-multilingual')) || '')
			.trim()
			.toUpperCase();
		if (!/^[A-Z]{2}$/.test(next)) return;
		try {
			await createVariant.mutateAsync({ postId: post.id, lang: selectedLang, country_code: next });
			setCountry(next);
			setToast({ tone: 'success', message: __('Country variant added.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			{targetLangs.length === 0 ? (
				<>
				<PageHeader
					title={sprintf(
						/* translators: %s: post title. */
						__('Translate: %s', 'gem-multilingual'),
						post.title
					)}
					description={sprintf(
						/* translators: %s: source language code. */
						__(
							'Source language: %s. Pick a target language and edit the translation.',
							'gem-multilingual'
						),
						defaultLang
					)}
					actions={
						<Link
							to="/posts"
							className="gemml-text-sm gemml-text-primary gemml-no-underline"
						>
							{__('← Back to posts', 'gem-multilingual')}
						</Link>
					}
				/>

				<Card>
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
						{__(
							'Add at least one non-default language to start translating posts.',
							'gem-multilingual'
						)}
					</p>
				</Card>
				</>
			) : (
				<>
					<div className="gemml-sticky-head gemml-sticky-head--gap">
						<header className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-x-4 gemml-gap-y-1 gemml-pb-3">
							<div className="gemml-min-w-0">
								<h1 className="gemml-m-0 gemml-truncate gemml-text-xl gemml-font-semibold gemml-text-heading">
									{sprintf(
										/* translators: %s: post title. */
										__('Translate: %s', 'gem-multilingual'),
										post.title
									)}
								</h1>
								<p className="gemml-m-0 gemml-text-xs gemml-text-description">
									{sprintf(
										/* translators: %s: source language code. */
										__('Source language: %s', 'gem-multilingual'),
										defaultLang
									)}
								</p>
							</div>
							<Link to="/posts" className="gemml-text-sm gemml-text-primary gemml-no-underline">
								{__('← Back to posts', 'gem-multilingual')}
							</Link>
						</header>

						<div className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-px-5">
							{/* Language · country · layout mode — one compact row */}
							<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-x-5 gemml-gap-y-2 gemml-border-b gemml-border-line gemml-py-3">
								<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1.5">
									{targetLangs.map((t) => (
										<button
											key={t.language.code}
											type="button"
											title={t.translation?.status || __('Not translated yet', 'gem-multilingual')}
											onClick={() => {
												setSelectedLang(t.language.code);
												setCountry('');
											}}
											className={`gemml-bare gemml-inline-flex gemml-cursor-pointer gemml-items-center gemml-gap-2 gemml-rounded-md gemml-border gemml-px-3 gemml-py-1.5 gemml-text-sm ${
												selectedLang === t.language.code
													? 'gemml-border-primary gemml-bg-primary gemml-text-white'
													: 'gemml-border-line gemml-bg-surface gemml-text-label hover:gemml-bg-body'
											}`}
										>
											<span
												aria-hidden="true"
												className={`gemml-h-2 gemml-w-2 gemml-rounded-full ${
													t.translation?.status === 'publish' || t.translation?.status === 'translated'
														? 'gemml-bg-emerald-400'
														: t.translation
															? 'gemml-bg-amber-400'
															: 'gemml-bg-gray-300'
												}`}
											/>
											{t.language.name}
										</button>
									))}
								</div>

								<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1.5">
									<span className="gemml-text-xs gemml-text-muted">{__('Country:', 'gem-multilingual')}</span>
									<VariantPill active={country === ''} onClick={() => setCountry('')}>
										{__('Default', 'gem-multilingual')}
									</VariantPill>
									{(variants.data || [])
										.filter((v) => (v.country_code || '') !== '')
										.map((v) => (
											<VariantPill
												key={v.country_code}
												active={country === v.country_code}
												onClick={() => setCountry(v.country_code)}
											>
												{v.country_code}
											</VariantPill>
										))}
									<button
										type="button"
										disabled={createVariant.isPending}
										onClick={addCountry}
										className="gemml-bare gemml-cursor-pointer gemml-border-0 gemml-bg-transparent gemml-px-1 gemml-text-xs gemml-text-primary hover:gemml-underline"
									>
										{__('+ Add', 'gem-multilingual')}
									</button>
								</div>

							<ModeSwitcher
								mode={mode}
								language={targetRow?.language?.name || selectedLang}
								country={country}
								variantRow={variantRow}
								isPromoting={promote.isPending}
								isDemoting={demote.isPending}
								onPromote={async (startFrom) => {
									try {
										await promote.mutateAsync({ postId: post.id, lang: selectedLang, country, startFrom });
										setTab('content');
										setToast({
											tone: 'success',
											message: __(
												'Switched to custom layout. Open it in your editor to design the page.',
												'gem-multilingual'
											),
										});
									} catch (err) {
										setToast({ tone: 'error', message: formatErrorMessage(err) });
									}
								}}
								onDemote={async () => {
									try {
										await demote.mutateAsync({ postId: post.id, lang: selectedLang, country });
										setTab('content');
										setToast({
											tone: 'success',
											message: __('Reverted to strings-only mode.', 'gem-multilingual'),
										});
									} catch (err) {
										setToast({ tone: 'error', message: formatErrorMessage(err) });
									}
								}}
							/>

							</div>

							{/* Tabs + editor style */}
							<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-2">
								<div className="gemml-flex">
									{[
										{ key: 'content', label: __('Content', 'gem-multilingual') },
										{ key: 'meta', label: __('Custom fields', 'gem-multilingual'), pro: 'custom_fields' },
										{ key: 'seo', label: __('SEO', 'gem-multilingual'), pro: 'seo_advanced' },
										{ key: 'history', label: __('History', 'gem-multilingual'), pro: 'revisions' },
									]
										.filter((t) => !t.pro || hasFeature(t.pro))
										.map((t) => (
											<button
												key={t.key}
												type="button"
												onClick={() => setTab(t.key)}
												className={`gemml-bare gemml-cursor-pointer gemml-border-0 gemml-border-b-2 gemml-bg-transparent gemml-px-4 gemml-py-3 gemml-text-sm ${
													tab === t.key
														? 'gemml-border-primary gemml-text-primary gemml-font-semibold'
														: 'gemml-border-transparent gemml-text-muted hover:gemml-text-ink'
												}`}
												style={{ borderBottomStyle: 'solid' }}
											>
												{t.label}
											</button>
										))}
								</div>

								{tab === 'content' && mode === 'string_only' && (
									<div className="gemml-flex gemml-items-center gemml-gap-1 gemml-text-xs">
										<span className="gemml-mr-1 gemml-text-muted">{__('Editor:', 'gem-multilingual')}</span>
										{[
											{ key: 'advanced', label: __('Advanced', 'gem-multilingual') },
											{ key: 'blocks', label: __('Blocks', 'gem-multilingual') },
											{ key: 'simple', label: __('Simple', 'gem-multilingual') },
										].map((o, i, all) => (
											<button
												key={o.key}
												type="button"
												onClick={() => setContentMode(o.key)}
												className={`gemml-bare gemml-cursor-pointer gemml-border gemml-border-line gemml-px-3 gemml-py-1 ${
													i === 0 ? 'gemml-rounded-l-md' : '-gemml-ml-px'
												} ${i === all.length - 1 ? 'gemml-rounded-r-md' : ''} ${
													activeContentMode === o.key ? 'gemml-bg-primary gemml-text-white' : 'gemml-bg-surface gemml-text-label'
												}`}
											>
												{o.label}
											</button>
										))}
									</div>
								)}
							</div>
						</div>
					</div>

					<div className="gemml-pt-1">
					{/* ---- Tab content ---- */}
					{tab === 'meta' ? (
						<MetaTab postId={post.id} sourceLang={defaultLang} targetLang={selectedLang} />
					) : tab === 'seo' ? (
						<SeoTab
							postId={post.id}
							sourceLang={defaultLang}
							targetLang={selectedLang}
							onToast={setToast}
						/>
					) : tab === 'history' ? (
						<HistoryTab postId={post.id} targetLang={selectedLang} />
					) : mode === 'string_only' ? (
						<>
							{activeContentMode === 'blocks' ? (
								<BlockwiseEditor
									postId={post.id}
									pageTitle={post.title}
									slug={post.slug}
									sourceLang={defaultLang}
									targetLang={selectedLang}
									country={country}
								/>
							) : activeContentMode === 'advanced' ? (
								<AdvancedEditor
									postId={post.id}
									pageTitle={post.title}
									slug={post.slug}
									sourceLang={defaultLang}
									targetLang={selectedLang}
									country={country}
								/>
							) : (
								<FieldsTab
									postId={post.id}
									pageTitle={post.title}
									slug={post.slug}
									sourceLang={defaultLang}
									targetLang={selectedLang}
									country={country}
								/>
							)}
						</>
					) : (
						<CustomLayoutPanel
							variantRow={variantRow}
							updatedAt={targetRow?.translation?.updated_at}
						/>
					)}
					</div>
				</>
			)}

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

function VariantPill({ active, onClick, children }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`gemml-bare gemml-rounded-full gemml-px-3 gemml-py-1 gemml-text-xs ${
				active
					? 'gemml-bg-primary gemml-text-white'
					: 'gemml-bg-surface gemml-border gemml-border-line gemml-text-label'
			}`}
		>
			{children}
		</button>
	);
}

function CustomLayoutPanel({ variantRow, updatedAt }) {
	if (!variantRow?.shadow_edit_url) {
		return (
			<Card>
				<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
					{__('Setting up the custom layout… this should only take a moment.', 'gem-multilingual')}
				</p>
			</Card>
		);
	}
	return (
		<Card title={__('Edit in WordPress', 'gem-multilingual')}>
			<p className="gemml-mb-3 gemml-text-sm gemml-text-label">
				{__(
					'This translation is a real WordPress post — edit it in Gutenberg, Elementor, Beaver, Divi, Bricks, or any builder you have installed.',
					'gem-multilingual'
				)}
			</p>
			<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
				<a
					href={variantRow.shadow_edit_url}
					target="_blank"
					rel="noopener noreferrer"
					className="gemml-inline-flex gemml-items-center gemml-gap-2 gemml-rounded-md gemml-bg-primary gemml-px-4 gemml-py-2 gemml-text-sm gemml-font-medium gemml-text-white gemml-no-underline hover:gemml-bg-primary-hover"
				>
					{__('Open in editor →', 'gem-multilingual')}
				</a>
				{updatedAt && (
					<span className="gemml-text-xs gemml-text-muted">
						{sprintf(
							/* translators: %s: ISO timestamp. */ __('Last edited %s', 'gem-multilingual'),
							updatedAt
						)}
					</span>
				)}
				<span className="gemml-ml-auto gemml-text-xs gemml-text-muted">
					{__('Shadow post ID', 'gem-multilingual')}: <code>{variantRow.shadow_post_id}</code>
				</span>
			</div>
			<p className="gemml-mt-4 gemml-mb-0 gemml-text-xs gemml-text-muted">
				{__(
					'Use "Revert to strings" in the mode switcher above to discard this layout and switch back to text-only translation.',
					'gem-multilingual'
				)}
			</p>
		</Card>
	);
}
