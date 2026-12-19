import { useEffect, useMemo, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';

import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import { TextArea } from '../../components/Input';
import { FormSkeleton } from '../../components/Skeleton';
import { usePostUnits, useSavePostUnits } from '../../hooks/usePostFields';
import { formatErrorMessage } from '../../lib/format';
import { PageAiButton } from './PageAiModal';
import ImageRow from './ImageRow';

const countPlaceholders = (s) => (String(s || '').match(/\{\d+\}/g) || []).length;

/**
 * Block-wise editor for Gutenberg and Elementor posts. One row per
 * translatable unit (a block's text/attribute, or an Elementor widget
 * setting): source on the left, translation on the right. Markup is hidden
 * behind `{N}` placeholders exactly like the other string editors, so only
 * text can be edited and the layout always follows the source.
 */
export default function BlockwiseEditor({ postId, pageTitle = '', slug = '', sourceLang, targetLang, country = '' }) {
	const data = usePostUnits(postId, targetLang, country);
	const save = useSavePostUnits();
	const [drafts, setDrafts] = useState({});
	const [filter, setFilter] = useState('all');
	const [toast, setToast] = useState(null);

	useEffect(() => {
		if (!data.data) return;
		const init = {};
		(data.data.units || []).forEach((u) => { init[u.id] = u.translation; });
		setDrafts(init);
	}, [data.data, targetLang, country]);

	const units = data.data?.units || [];
	const done = useMemo(() => units.filter((u) => (drafts[u.id] ?? '').trim() !== '').length, [units, drafts]);
	const dirty = useMemo(() => units.some((u) => (drafts[u.id] ?? '') !== u.translation), [units, drafts]);

	if (data.isLoading) return <FormSkeleton />;
	if (!data.data) return null;

	const { builder } = data.data;
	const set = (id, value) => setDrafts((d) => ({ ...d, [id]: value }));

	const submit = async () => {
		try {
			await save.mutateAsync({
				postId,
				lang: targetLang,
				country,
				units: units.map((u) => ({ id: u.id, value: drafts[u.id] ?? '' })),
			});
			setToast({ tone: 'success', message: __('Translations saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const copyAllEmpty = () => {
		setDrafts((d) => {
			const next = { ...d };
			units.forEach((u) => { if (u.kind !== 'image' && !(next[u.id] ?? '').trim()) next[u.id] = u.source; });
			return next;
		});
	};

	const shown = units.filter((u) => {
		const filled = (drafts[u.id] ?? '').trim() !== '';
		return filter === 'all' || (filter === 'todo' ? !filled : filled);
	});

	const builderLabel = builder === 'elementor'
		? __('Elementor widgets', 'gem-multilingual')
		: builder === 'gutenberg'
			? __('Gutenberg blocks', 'gem-multilingual')
			: __('Classic content', 'gem-multilingual');

	return (
		<>
			<Card title={sprintf(
				/* translators: %s: builder name e.g. "Gutenberg blocks". */
				__('Block-wise translation · %s', 'gem-multilingual'),
				builderLabel
			)}>
				<p className="gemml-mb-3 gemml-mt-0 gemml-text-xs gemml-text-muted">
					{__('Translate each block on its own. Block structure and styling follow the source; use {1} {2} placeholders to keep bold text, links and line breaks.', 'gem-multilingual')}
				</p>
				{units.length === 0 && (
					<p className="gemml-text-sm gemml-text-muted">{__('Nothing to translate in this post.', 'gem-multilingual')}</p>
				)}

				<div className="gemml-mb-4 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
					<div className="gemml-min-w-[160px]">
						<div className="gemml-mb-1 gemml-text-xs gemml-text-label">
							{sprintf(
								/* translators: 1: translated count, 2: total count. */
								__('%1$d of %2$d translated', 'gem-multilingual'),
								done,
								units.length
							)}
						</div>
						<div className="gemml-h-1.5 gemml-w-full gemml-overflow-hidden gemml-rounded-full gemml-bg-body">
							<div
								className="gemml-h-full gemml-bg-emerald-400"
								style={{ width: `${units.length ? (done / units.length) * 100 : 0}%` }}
							/>
						</div>
					</div>
					<div className="gemml-inline-flex">
						{[
							{ k: 'all', l: __('All', 'gem-multilingual') },
							{ k: 'todo', l: __('Untranslated', 'gem-multilingual') },
							{ k: 'done', l: __('Translated', 'gem-multilingual') },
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
					<div className="gemml-ml-auto gemml-flex gemml-items-center gemml-gap-2">
						<PageAiButton
							items={units.filter((u) => u.kind !== 'image').map((u) => ({ key: u.id, source: u.source, context: u.label }))}
							drafts={drafts}
							pageTitle={pageTitle}
							slug={slug}
							sourceLang={sourceLang}
							targetLang={targetLang}
							onApply={(map) => setDrafts((d) => ({ ...d, ...map }))}
							onNotify={setToast}
						/>
						<Button type="button" variant="secondary" size="sm" onClick={copyAllEmpty}>
							{__('Copy source to empty', 'gem-multilingual')}
						</Button>
						<Button type="button" size="sm" loading={save.isPending} disabled={!dirty} onClick={submit}>
							{__('Save all', 'gem-multilingual')}
						</Button>
					</div>
				</div>

				<div className="gemml-flex gemml-flex-col gemml-gap-3">
					{shown.map((u) => (
						<UnitRow
							key={u.id}
							onNotify={setToast}
							unit={u}
							draft={drafts[u.id] ?? ''}
							onChange={(v) => set(u.id, v)}
						/>
					))}
					{shown.length === 0 && units.length > 0 && (
						<p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('No blocks match this filter.', 'gem-multilingual')}</p>
					)}
				</div>
			</Card>
			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

function UnitRow({ unit, draft, onChange, onNotify }) {
	if (unit.kind === 'image') {
		return (
			<ImageRow
				label={unit.label}
				type={unit.type}
				source={unit.source}
				count={unit.count}
				draft={draft}
				onChange={onChange}
				onNotify={onNotify}
			/>
		);
	}
	const filled = draft.trim() !== '';
	const mismatch = filled && countPlaceholders(draft) !== countPlaceholders(unit.source);
	const single = unit.kind === 'attr' || (unit.type.startsWith('post:') && unit.id !== 'body') || (unit.kind === 'setting' && unit.source.length < 80);
	const rows = single ? 2 : Math.min(8, Math.max(3, Math.ceil(unit.source.length / 70)));

	return (
		<div className="gemml-rounded-md gemml-border gemml-border-line gemml-p-3">
			<div className="gemml-mb-2 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2 gemml-text-xs">
				<code title={unit.type}>{unit.label}</code>
				{unit.count > 1 && (
					<span className="gemml-text-muted">
						{sprintf(
							/* translators: %d: number of places the same text is used. */
							__('used %d×', 'gem-multilingual'),
							unit.count
						)}
					</span>
				)}
				<span
					className={clsx(
						'gemml-ml-auto gemml-rounded gemml-px-2 gemml-py-0.5',
						filled ? 'gemml-bg-emerald-100 gemml-text-emerald-800' : 'gemml-bg-body gemml-text-muted'
					)}
				>
					{filled ? __('Translated', 'gem-multilingual') : __('Untranslated', 'gem-multilingual')}
				</span>
			</div>
			<div className="gemml-grid gemml-grid-cols-1 lg:gemml-grid-cols-2 gemml-gap-3">
				<TextArea rows={rows} value={unit.source} readOnly className="gemml-bg-body" aria-label={__('Source', 'gem-multilingual')} />
				<div className="gemml-flex gemml-gap-2">
					<TextArea
						rows={rows}
						value={draft}
						onChange={(e) => onChange(e.target.value)}
						placeholder={__('Translation', 'gem-multilingual')}
						aria-label={__('Translation', 'gem-multilingual')}
					/>
					<button
						type="button"
						title={__('Copy source', 'gem-multilingual')}
						aria-label={__('Copy source', 'gem-multilingual')}
						onClick={() => onChange(unit.source)}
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
