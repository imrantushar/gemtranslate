import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import SearchBox from '../../components/SearchBox';
import { TextArea } from '../../components/Input';
import { FormSkeleton, PageSkeleton } from '../../components/Skeleton';
import { PageAiButton } from '../Posts/PageAiModal';
import {
	useCreateCustomPart,
	usePatternItems,
	usePatternUnits,
	usePatternVariants,
	useRemoveCustomPart,
	useSavePatternTranslations,
} from '../../hooks/usePatterns';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';
import { canManage } from '../../lib/currentUser';
import ModeSwitcher from '../Posts/ModeSwitcher';
import CountryLayouts from './CountryLayouts';

const START_OPTIONS = [
	{
		value: 'copy',
		label: __('Copy of the original', 'gem-multilingual'),
		hint: __('Start from the original blocks. Texts you translated here still apply on the site.', 'gem-multilingual'),
	},
	{
		value: 'blank',
		label: __('Blank', 'gem-multilingual'),
		hint: __('Start with an empty template part and build it from scratch.', 'gem-multilingual'),
	},
];

/**
 * Strings only / Custom layout for one language (and country). A custom layout
 * is its own template part, shown instead of the original to that audience and
 * built in the Site Editor.
 */
function CustomLayoutSwitch({ item, lang, country, languageName, onNotify }) {
	const variants = usePatternVariants(item.id);
	const create = useCreateCustomPart();
	const remove = useRemoveCustomPart();

	if (!canManage || !variants.data) return null;

	const rule = (variants.data.rules || []).find((r) => r.lang === lang && r.country === country);
	const editUrl = rule
		? `${window.gemml?.adminUrl || '/wp-admin/'}site-editor.php?postType=wp_template_part&postId=${encodeURIComponent(rule.use)}&canvas=edit`
		: '';

	const run = async (promise, message) => {
		try {
			await promise;
			onNotify({ tone: 'success', message });
		} catch (err) {
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<ModeSwitcher
			mode={rule ? 'custom_layout' : 'string_only'}
			language={languageName}
			country={country}
			variantRow={{ shadow_edit_url: editUrl }}
			startOptions={START_OPTIONS}
			customHint={__('Build a separate template part for this language in the Site Editor. Visitors in this language see it instead of the original.', 'gem-multilingual')}
			chooserText={__('Where should the new template part start from? It opens in the Site Editor.', 'gem-multilingual')}
			demoteConfirm={__('Show the original template part again? The custom copy stays in the Site Editor.', 'gem-multilingual')}
			isPromoting={create.isPending}
			isDemoting={remove.isPending}
			onPromote={(start) =>
				run(
					create.mutateAsync({ part: item.id, lang, country, start }),
					__('Custom layout created. Use “Open in editor” to design it.', 'gem-multilingual')
				)
			}
			onDemote={() => run(remove.mutateAsync({ part: item.id, lang, country }), __('Back to the original layout.', 'gem-multilingual'))}
		/>
	);
}

const countPlaceholders = (s) => (String(s || '').match(/\{\d+\}/g) || []).length;

function VariantPill({ active, onClick, children }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={clsx(
				'gemml-bare gemml-cursor-pointer gemml-rounded-full gemml-border gemml-px-3 gemml-py-1 gemml-text-xs',
				active
					? 'gemml-border-primary gemml-bg-primary gemml-text-white'
					: 'gemml-border-line gemml-bg-surface gemml-text-label hover:gemml-bg-body'
			)}
		>
			{children}
		</button>
	);
}

/**
 * Translate one template part, synced pattern or navigation menu. Same layout
 * as the post editor: language buttons and country pills on top, then the
 * block-wise editor (source on the left, translation on the right).
 */
export default function PatternEditor() {
	const [params] = useSearchParams();
	const itemId = params.get('item') || '';
	const items = usePatternItems();
	const languages = useLanguages();
	const [lang, setLang] = useState(params.get('lang') || '');
	const [country, setCountry] = useState('');
	const [extraCountries, setExtraCountries] = useState([]);
	const [tab, setTab] = useState('content');
	const [toast, setToast] = useState(null);

	const item = (items.data?.rows || []).find((r) => r.id === itemId);
	const targetLangs = (languages.data || []).filter((l) => !l.is_default && l.active);
	const sourceLang = (languages.data || []).find((l) => l.is_default)?.code || '';

	useEffect(() => {
		if (!lang && targetLangs.length) setLang(targetLangs[0].code);
	}, [lang, targetLangs]);

	if (items.isLoading || languages.isLoading) return <PageSkeleton />;

	const back = (
		<Link to="/patterns" className="gemml-text-sm gemml-text-primary gemml-no-underline">
			{__('← Back to patterns', 'gem-multilingual')}
		</Link>
	);

	if (!item || targetLangs.length === 0) {
		return (
			<>
				<PageHeader title={__('Patterns', 'gem-multilingual')} actions={back} />
				<Card>
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
						{targetLangs.length === 0
							? __('Add at least one non-default language to start translating patterns.', 'gem-multilingual')
							: __('Pattern not found. It may have been removed or have no translatable text.', 'gem-multilingual')}
					</p>
				</Card>
			</>
		);
	}

	const countries = [...new Set([...(items.data?.meta?.countries?.[lang] || []), ...extraCountries])];

	const addCountry = () => {
		// eslint-disable-next-line no-alert
		const next = (window.prompt(__('ISO 2-letter country code (e.g. CA)', 'gem-multilingual')) || '').trim().toUpperCase();
		if (!/^[A-Z]{2}$/.test(next)) return;
		setExtraCountries((e) => [...e, next]);
		setCountry(next);
	};

	const dotFor = (code) => {
		const done = item.progress?.[code] || 0;
		if (done >= item.total) return 'gemml-bg-emerald-400';
		return done > 0 ? 'gemml-bg-amber-400' : 'gemml-bg-gray-300';
	};

	const tabs = [
		{ key: 'content', label: __('Content', 'gem-multilingual') },
		...(item.type === 'template_part' ? [{ key: 'layouts', label: __('Country layouts', 'gem-multilingual') }] : []),
	];

	return (
		<>
			<div className="gemml-sticky-head gemml-sticky-head--gap">
				<header className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-x-4 gemml-gap-y-1 gemml-pb-3">
					<div className="gemml-min-w-0">
						<h1 className="gemml-m-0 gemml-truncate gemml-text-xl gemml-font-semibold gemml-text-heading">
							{sprintf(/* translators: %s: pattern name. */ __('Translate: %s', 'gem-multilingual'), item.title)}
						</h1>
						<p className="gemml-m-0 gemml-text-xs gemml-text-description">
							{sprintf(/* translators: %s: source language code. */ __('Source language: %s', 'gem-multilingual'), sourceLang)}
						</p>
					</div>
					{back}
				</header>

				<div className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-px-5">
					<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-x-5 gemml-gap-y-2 gemml-border-b gemml-border-line gemml-py-3">
						<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1.5">
							{targetLangs.map((l) => (
								<button
									key={l.code}
									type="button"
									onClick={() => {
										setLang(l.code);
										setCountry('');
										setExtraCountries([]);
									}}
									className={clsx(
										'gemml-bare gemml-inline-flex gemml-cursor-pointer gemml-items-center gemml-gap-2 gemml-rounded-md gemml-border gemml-px-3 gemml-py-1.5 gemml-text-sm',
										lang === l.code
											? 'gemml-border-primary gemml-bg-primary gemml-text-white'
											: 'gemml-border-line gemml-bg-surface gemml-text-label hover:gemml-bg-body'
									)}
								>
									<span aria-hidden="true" className={clsx('gemml-h-2 gemml-w-2 gemml-rounded-full', dotFor(l.code))} />
									{l.name}
								</button>
							))}
						</div>

						<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1.5">
							<span className="gemml-text-xs gemml-text-muted">{__('Country:', 'gem-multilingual')}</span>
							<VariantPill active={country === ''} onClick={() => setCountry('')}>
								{__('Default', 'gem-multilingual')}
							</VariantPill>
							{countries.map((c) => (
								<VariantPill key={c} active={country === c} onClick={() => setCountry(c)}>
									{c}
								</VariantPill>
							))}
							<button
								type="button"
								onClick={addCountry}
								className="gemml-bare gemml-cursor-pointer gemml-border-0 gemml-bg-transparent gemml-px-1 gemml-text-xs gemml-text-primary hover:gemml-underline"
							>
								{__('+ Add', 'gem-multilingual')}
							</button>
							{item.type === 'template_part' && (
								<CustomLayoutSwitch
									item={item}
									lang={lang}
									country={country}
									languageName={targetLangs.find((l) => l.code === lang)?.name || lang}
									onNotify={setToast}
								/>
							)}
						</div>
					</div>

					<div className="gemml-flex">
						{tabs.map((t) => (
							<button
								key={t.key}
								type="button"
								onClick={() => setTab(t.key)}
								className={clsx(
									'gemml-bare gemml-cursor-pointer gemml-border-0 gemml-border-b-2 gemml-bg-transparent gemml-px-4 gemml-py-3 gemml-text-sm',
									tab === t.key
										? 'gemml-border-primary gemml-text-primary gemml-font-semibold'
										: 'gemml-border-transparent gemml-text-muted hover:gemml-text-ink'
								)}
								style={{ borderBottomStyle: 'solid' }}
							>
								{t.label}
							</button>
						))}
					</div>
				</div>
			</div>

			<div className="gemml-pt-1">
				{tab === 'layouts' ? (
					<CountryLayouts part={item.id} title={item.title} languages={targetLangs} onNotify={setToast} />
				) : (
					<ContentEditor
						key={`${item.id}:${lang}:${country}`}
						item={item}
						lang={lang}
						country={country}
						sourceLang={sourceLang}
						onNotify={setToast}
					/>
				)}
			</div>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

function ContentEditor({ item, lang, country, sourceLang, onNotify }) {
	const data = usePatternUnits(item.id, lang, country);
	const save = useSavePatternTranslations();
	const [drafts, setDrafts] = useState({});
	const [filter, setFilter] = useState('all');
	const [search, setSearch] = useState('');

	const units = data.data || [];
	useEffect(() => {
		const init = {};
		units.forEach((u) => { init[u.source] = u.translation; });
		setDrafts(init);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [data.data]);

	const valueOf = (u) => drafts[u.source] ?? u.translation;
	const changed = useMemo(() => units.filter((u) => (drafts[u.source] ?? u.translation) !== u.translation), [units, drafts]);
	const done = units.filter((u) => valueOf(u).trim() !== '').length;

	const saveRef = useRef(null);
	useEffect(() => {
		const onKey = (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
				e.preventDefault();
				saveRef.current?.();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, []);

	const submit = async () => {
		if (changed.length === 0) return;
		try {
			await save.mutateAsync({
				lang,
				country,
				units: changed.map((u) => ({ source: u.source, translation: drafts[u.source] ?? '' })),
			});
			onNotify({ tone: 'success', message: __('Translations saved.', 'gem-multilingual') });
		} catch (err) {
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		}
	};
	saveRef.current = submit;

	const copyAllEmpty = () =>
		setDrafts((d) => {
			const next = { ...d };
			units.forEach((u) => { if (!(next[u.source] ?? '').trim()) next[u.source] = u.source.trim(); });
			return next;
		});

	const q = search.trim().toLowerCase();
	const shown = units.filter((u) => {
		const filled = valueOf(u).trim() !== '';
		if (filter === 'todo' && filled) return false;
		if (filter === 'done' && !filled) return false;
		return !q || u.source.toLowerCase().includes(q) || valueOf(u).toLowerCase().includes(q);
	});

	if (data.isLoading) return <FormSkeleton />;

	return (
		<Card
			title={
				country
					? sprintf(/* translators: 1: pattern name, 2: country code. */ __('Block-wise translation · %1$s · %2$s', 'gem-multilingual'), item.title, country)
					: sprintf(/* translators: %s: pattern name. */ __('Block-wise translation · %s', 'gem-multilingual'), item.title)
			}
		>
			<p className="gemml-mb-3 gemml-mt-0 gemml-text-xs gemml-text-muted">
				{country
					? __('Texts you fill in here are shown only to visitors from this country. Empty ones keep using the language text.', 'gem-multilingual')
					: __('Translate each text on its own. Block structure and styling follow the source; use {1} {2} placeholders to keep bold text, links and line breaks.', 'gem-multilingual')}
			</p>
			{units.length === 0 && (
				<p className="gemml-text-sm gemml-text-muted">{__('Nothing to translate here.', 'gem-multilingual')}</p>
			)}

			<div className="gemml-mb-4 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
				<div className="gemml-min-w-[160px]">
					<div className="gemml-mb-1 gemml-text-xs gemml-text-label">
						{country
							? sprintf(/* translators: 1: customised count, 2: total, 3: country. */ __('%1$d of %2$d customised for %3$s', 'gem-multilingual'), done, units.length, country)
							: sprintf(/* translators: 1: translated count, 2: total count. */ __('%1$d of %2$d translated', 'gem-multilingual'), done, units.length)}
					</div>
					<div className="gemml-h-1.5 gemml-w-full gemml-overflow-hidden gemml-rounded-full gemml-bg-body">
						<div className="gemml-h-full gemml-bg-emerald-400" style={{ width: `${units.length ? (done / units.length) * 100 : 0}%` }} />
					</div>
				</div>
				<div className="gemml-inline-flex">
					{[
						{ k: 'all', l: __('All', 'gem-multilingual') },
						{ k: 'todo', l: country ? __('Uses language text', 'gem-multilingual') : __('Untranslated', 'gem-multilingual') },
						{ k: 'done', l: country ? __('Country text', 'gem-multilingual') : __('Translated', 'gem-multilingual') },
					].map((o, i) => (
						<button
							key={o.k}
							type="button"
							onClick={() => setFilter(o.k)}
							className={clsx(
								'gemml-bare gemml-cursor-pointer gemml-border gemml-border-line gemml-px-3 gemml-py-1 gemml-text-xs',
								i === 0 && 'gemml-rounded-l-md',
								i === 2 && 'gemml-rounded-r-md',
								i > 0 && '-gemml-ml-px',
								filter === o.k ? 'gemml-bg-primary gemml-text-white' : 'gemml-bg-surface gemml-text-label'
							)}
						>
							{o.l}
						</button>
					))}
				</div>
				<SearchBox value={search} onSearch={setSearch} placeholder={__('Search texts…', 'gem-multilingual')} delay={200} />
				<div className="gemml-ml-auto gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2">
					{!country && (
						<PageAiButton
							items={units.map((u) => ({ key: u.source, source: u.source, context: u.label }))}
							drafts={drafts}
							pageTitle={item.title}
							slug={item.id}
							sourceLang={sourceLang}
							targetLang={lang}
							onApply={(map) => setDrafts((d) => ({ ...d, ...map }))}
							onNotify={onNotify}
						/>
					)}
					{!country && (
						<Button type="button" variant="secondary" size="sm" onClick={copyAllEmpty}>
							{__('Copy source to empty', 'gem-multilingual')}
						</Button>
					)}
					<Button type="button" size="sm" loading={save.isPending} disabled={changed.length === 0} onClick={submit}>
						{changed.length
							? sprintf(/* translators: %d: unsaved texts. */ __('Save all (%d)', 'gem-multilingual'), changed.length)
							: __('Save all', 'gem-multilingual')}
					</Button>
				</div>
			</div>

			<div className="gemml-flex gemml-flex-col gemml-gap-3">
				{shown.map((u) => (
					<UnitRow
						key={u.source}
						unit={u}
						draft={valueOf(u)}
						country={country}
						onChange={(v) => setDrafts((d) => ({ ...d, [u.source]: v }))}
					/>
				))}
				{shown.length === 0 && units.length > 0 && (
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('No texts match this filter.', 'gem-multilingual')}</p>
				)}
			</div>
		</Card>
	);
}

function UnitRow({ unit, draft, country, onChange }) {
	const filled = draft.trim() !== '';
	const mismatch = filled && countPlaceholders(draft) !== countPlaceholders(unit.source);
	const source = unit.source.trim();
	const rows = Math.min(8, Math.max(3, Math.ceil(source.length / 70)));
	const copyText = country ? unit.fallback || source : source;

	return (
		<div className="gemml-rounded-md gemml-border gemml-border-line gemml-p-3">
			<div className="gemml-mb-2 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2 gemml-text-xs">
				<code>{unit.label}</code>
				<span
					className={clsx(
						'gemml-ml-auto gemml-rounded gemml-px-2 gemml-py-0.5',
						filled ? 'gemml-bg-emerald-100 gemml-text-emerald-800' : 'gemml-bg-body gemml-text-muted'
					)}
				>
					{country
						? filled ? __('Country text', 'gem-multilingual') : __('Uses language text', 'gem-multilingual')
						: filled ? __('Translated', 'gem-multilingual') : __('Untranslated', 'gem-multilingual')}
				</span>
			</div>
			<div className="gemml-grid gemml-grid-cols-1 gemml-gap-3 lg:gemml-grid-cols-2">
				<TextArea rows={rows} value={source} readOnly className="gemml-bg-body" aria-label={__('Source', 'gem-multilingual')} />
				<div className="gemml-flex gemml-gap-2">
					<TextArea
						rows={rows}
						value={draft}
						onChange={(e) => onChange(e.target.value)}
						placeholder={country ? copyText : __('Translation', 'gem-multilingual')}
						aria-label={__('Translation', 'gem-multilingual')}
					/>
					<button
						type="button"
						title={__('Copy source', 'gem-multilingual')}
						onClick={() => onChange(copyText)}
						className="gemml-bare gemml-h-8 gemml-shrink-0 gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-px-2 gemml-text-xs gemml-text-label hover:gemml-bg-body"
					>
						{__('Copy', 'gem-multilingual')}
					</button>
				</div>
			</div>
			{mismatch && (
				<div className="gemml-mt-2 gemml-text-xs gemml-text-amber-800">
					{sprintf(
						/* translators: 1: placeholder count in source, 2: in translation. */
						__('Source has %1$d placeholders; translation has %2$d.', 'gem-multilingual'),
						countPlaceholders(unit.source),
						countPlaceholders(draft)
					)}
				</div>
			)}
		</div>
	);
}
