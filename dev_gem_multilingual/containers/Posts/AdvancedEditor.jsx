import { useEffect, useMemo, useRef, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Card from '../../components/Card';
import Button from '../../components/Button';
import Icon from '../../components/Icon';
import TopbarActions from '../../components/TopbarActions';
import Toast from '../../components/Toast';
import { FormSkeleton } from '../../components/Skeleton';
import TokenField from '../../components/TokenField';
import {
	usePostFields,
	useSavePostFields,
	useConfirmedSegments,
	useSaveConfirmedSegments,
} from '../../hooks/usePostFields';
import { splitSentences, joinSegments, segmentHash } from '../../lib/segment';
import { buildToolbar, describeToken, countTokens } from '../../lib/tokens';
import { formatErrorMessage } from '../../lib/format';
import { PageAiButton } from './PageAiModal';
import ImageRow, { hasText } from './ImageRow';

/**
 * WPML-style Advanced translation editor. Sentence-segmented, side-by-side,
 * with a formatting toolbar (no raw {N} tokens) and per-segment completion +
 * progress.
 *
 * Segmentation is presentational only — on save each field's segments are
 * re-joined into the one tokenised whole-field string the storage/render
 * contract expects (see lib/segment.js).
 */
export default function AdvancedEditor({ postId, pageTitle = '', slug = '', sourceLang, targetLang, country = '' }) {
	const data = usePostFields(postId, targetLang, country);
	const confirmedQ = useConfirmedSegments(postId, targetLang, country);
	const save = useSavePostFields();
	const saveConfirmed = useSaveConfirmedSegments();

	const [drafts, setDrafts] = useState({}); // { path: [segTranslation, …] }
	const [toast, setToast] = useState(null);

	// Editable fields with a non-empty source, each split into source segments.
	const fields = useMemo(() => {
		const raw = data.data?.fields || [];
		return raw
			.filter((f) => String(f.source || '').trim() !== '' && (f.kind === 'image' || hasText(f.source)))
			.map((f) => {
				// An image has no sentences: its draft is a single replacement URL.
				if (f.kind === 'image') {
					return { ...f, isImage: true, segs: [], initial: [String(f.translation || '')], collapsed: false };
				}
				const segs = splitSentences(f.source);
				let collapsed = false;
				let initial = segs.map(() => '');
				const existing = String(f.translation || '');
				if (existing.trim() !== '') {
					const tsegs = splitSentences(existing);
					if (tsegs.length === segs.length) {
						initial = tsegs.map((t) => t.core);
					} else {
						// Can't align a Simple-mode translation to sentences — keep the
						// whole field as a single safe segment so nothing is lost.
						collapsed = true;
						return {
							...f,
							segs: [{ core: f.source, trail: '' }],
							initial: [existing],
							collapsed,
						};
					}
				}
				return { ...f, segs, initial, collapsed };
			});
	}, [data.data]);

	// Seed drafts whenever the field set changes (post/lang/country switch).
	useEffect(() => {
		const next = {};
		fields.forEach((f) => {
			next[f.path] = f.initial.slice();
		});
		setDrafts(next);
	}, [fields]);

	const confirmedSet = useMemo(() => new Set(confirmedQ.data?.confirmed || []), [confirmedQ.data]);

	// ---- Progress ----
	const { totalSegs, translatedSegs, confirmedSegs } = useMemo(() => {
		let total = 0;
		let translated = 0;
		let confirmed = 0;
		fields.forEach((f) => {
			f.segs.forEach((seg, i) => {
				total++;
				const val = (drafts[f.path]?.[i] ?? '').trim();
				if (val !== '') translated++;
				if (confirmedSet.has(segKey(f.path, i, seg.core))) confirmed++;
			});
		});
		return {
			totalSegs: total,
			translatedSegs: translated,
			confirmedSegs: confirmed,
		};
	}, [fields, drafts, confirmedSet]);

	if (data.isLoading) return <FormSkeleton />;
	if (!data.data) return null;
	if (fields.length === 0) {
		return (
			<Card>
				<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
					{__('This post has no translatable text.', 'gem-multilingual')}
				</p>
			</Card>
		);
	}

	const setSeg = (path, idx, val) =>
		setDrafts((d) => {
			const arr = (d[path] || []).slice();
			arr[idx] = val;
			return { ...d, [path]: arr };
		});

	const persistConfirmed = (nextSet) => {
		saveConfirmed.mutate({
			postId,
			lang: targetLang,
			country,
			confirmed: Array.from(nextSet),
		});
	};

	const toggleConfirm = (path, idx, core) => {
		const key = segKey(path, idx, core);
		const next = new Set(confirmedSet);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		persistConfirmed(next);
	};

	const saveAll = async () => {
		const payload = fields.map((f) => ({
			path: f.path,
			source: f.source,
			value: f.isImage ? (drafts[f.path]?.[0] ?? '') : joinSegments(f.segs, drafts[f.path] || []),
		}));
		try {
			await save.mutateAsync({
				postId,
				lang: targetLang,
				country,
				fields: payload,
			});
			setToast({
				tone: 'success',
				message: __('Translations saved.', 'gem-multilingual'),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	// One AI row per sentence segment, in page order. Row key = "path#index".
	const aiItems = fields.flatMap((f) =>
		f.segs.map((seg, i) => ({ key: `${f.path}#${i}`, source: seg.core, context: labelFor(f) }))
	);
	const aiDrafts = {};
	fields.forEach((f) => {
		(drafts[f.path] || []).forEach((v, i) => {
			aiDrafts[`${f.path}#${i}`] = v;
		});
	});
	const applyAi = (map) =>
		setDrafts((d) => {
			const next = { ...d };
			Object.entries(map).forEach(([key, value]) => {
				const at = key.lastIndexOf('#');
				const path = key.slice(0, at);
				const arr = (next[path] || []).slice();
				arr[Number(key.slice(at + 1))] = value;
				next[path] = arr;
			});
			return next;
		});

	const pct = totalSegs ? Math.round((confirmedSegs / totalSegs) * 100) : 0;

	return (
		<>
			{/* Save lives in the global header so it stays reachable while scrolling. */}
			<TopbarActions>
				<Button onClick={saveAll} loading={save.isPending}>
					{__('Save translations', 'gem-multilingual')}
				</Button>
			</TopbarActions>

			<div className="gemml-mb-4 gemml-flex gemml-items-center gemml-gap-4">
				<div className="gemml-h-1.5 gemml-w-48 gemml-flex-shrink-0 gemml-overflow-hidden gemml-rounded-full gemml-bg-line">
					<div
						className="gemml-h-full gemml-rounded-full gemml-bg-green-500 gemml-transition-all"
						style={{ width: `${pct}%` }}
					/>
				</div>
				<span className="gemml-text-sm gemml-text-ink">
					{sprintf(
						/* translators: 1: confirmed count, 2: total, 3: percent. */
						__('%1$d of %2$d segments complete (%3$d%%)', 'gem-multilingual'),
						confirmedSegs,
						totalSegs,
						pct
					)}
				</span>
				<span className="gemml-text-xs gemml-text-muted">
					{sprintf(
						/* translators: %d: translated segment count. */
						__('%d translated', 'gem-multilingual'),
						translatedSegs
					)}
				</span>
				<div className="gemml-ml-auto">
					<PageAiButton
						items={aiItems}
						drafts={aiDrafts}
						pageTitle={pageTitle}
						slug={slug}
						sourceLang={sourceLang}
						targetLang={targetLang}
						onApply={applyAi}
						onNotify={setToast}
					/>
				</div>
			</div>

			<div className="gemml-flex gemml-flex-col gemml-gap-5">
				{fields.map((f) =>
					f.isImage ? (
						<ImageRow
							key={f.path}
							label={__('Image', 'gem-multilingual')}
							type={f.block}
							source={f.source}
							draft={drafts[f.path]?.[0] ?? ''}
							onChange={(v) => setSeg(f.path, 0, v)}
							onNotify={setToast}
						/>
					) : (
					<FieldGroup
						key={f.path}
						field={f}
						drafts={drafts[f.path] || []}
						confirmedSet={confirmedSet}
						onChangeSeg={setSeg}
						onToggleConfirm={toggleConfirm}
					/>
					)
				)}
			</div>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

/** Segment key mirrors the backend hash validation (hex). */
function segKey(path, idx, core) {
	return segmentHash(`${path}#${idx}#${core}`);
}

function labelFor(f) {
	if (f.path === 'title') return __('Title', 'gem-multilingual');
	if (f.path === 'excerpt') return __('Excerpt', 'gem-multilingual');
	if (f.path === 'body') return __('Body', 'gem-multilingual');
	return f.block + (f.kind === 'attr' ? ` · ${f.attr}` : '');
}

function FieldGroup({
	field,
	drafts,
	confirmedSet,
	onChangeSeg,
	onToggleConfirm,
}) {
	const toolbar = useMemo(() => buildToolbar(field.tokens || {}), [field.tokens]);
	return (
		<div className="gemml-rounded-lg gemml-border gemml-border-line gemml-bg-surface">
			<div className="gemml-border-b gemml-border-line gemml-px-4 gemml-py-2 gemml-text-xs gemml-font-semibold gemml-uppercase gemml-tracking-wide gemml-text-muted">
				{labelFor(field)}
				{field.collapsed && (
					<span className="gemml-ml-2 gemml-rounded gemml-bg-body gemml-px-1.5 gemml-py-0.5 gemml-normal-case gemml-text-[10px] gemml-text-muted">
						{__('whole field', 'gem-multilingual')}
					</span>
				)}
			</div>
			<div className="gemml-divide-y gemml-divide-gemml-border">
				{field.segs.map((seg, i) => (
					<SegmentRow
						key={`${field.path}-${i}`}
						seg={seg}
						tokens={field.tokens || {}}
						toolbar={toolbar}
						draft={drafts[i] ?? ''}
						confirmed={confirmedSet.has(segKey(field.path, i, seg.core))}
						onChange={(v) => onChangeSeg(field.path, i, v)}
						onToggleConfirm={() => onToggleConfirm(field.path, i, seg.core)}
					/>
				))}
			</div>
		</div>
	);
}

function SegmentRow({
	seg,
	tokens,
	toolbar,
	draft,
	confirmed,
	onChange,
	onToggleConfirm,
}) {
	const insertRef = useRef(null);

	const srcTokens = countTokens(seg.core);
	const dstTokens = countTokens(draft);
	const mismatch = draft.trim() !== '' && srcTokens !== dstTokens;
	const empty = draft.trim() === '';

	return (
		<div className="gemml-grid gemml-grid-cols-1 gemml-gap-x-4 gemml-gap-y-1 gemml-px-4 gemml-py-3 lg:gemml-grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
			{/* Column heads: the boxes below start on the same line. */}
			<div className="gemml-hidden lg:gemml-block" aria-hidden="true" />
			<div className="gemml-flex gemml-h-8 gemml-items-center gemml-text-xs gemml-font-medium gemml-text-muted">
				{__('Source', 'gem-multilingual')}
			</div>
			<div className="gemml-flex gemml-h-8 gemml-flex-wrap gemml-items-center gemml-gap-1">
				<span className="gemml-mr-1 gemml-text-xs gemml-font-medium gemml-text-muted">
					{__('Translation', 'gem-multilingual')}
				</span>
				{toolbar.map((a) => (
					<button
						key={`${a.type}-${a.open}`}
						type="button"
						title={a.label}
						onClick={() => insertRef.current && insertRef.current(a)}
						className="gemml-bare gemml-cursor-pointer gemml-rounded gemml-border gemml-border-line gemml-bg-surface gemml-px-2 gemml-py-1 gemml-text-xs gemml-font-semibold gemml-text-muted hover:gemml-bg-body"
					>
						{a.glyph}
					</button>
				))}
			</div>

			{/* Mark complete: a checkbox in the gutter, level with the boxes. */}
			<label
				title={
					empty
						? __('Translate this segment first', 'gem-multilingual')
						: confirmed
							? __('Marked complete', 'gem-multilingual')
							: __('Mark complete', 'gem-multilingual')
				}
				className={`gemml-flex gemml-items-start gemml-gap-2 gemml-pt-2.5 gemml-text-xs gemml-text-muted ${
					empty ? 'gemml-cursor-not-allowed gemml-opacity-50' : 'gemml-cursor-pointer'
				}`}
			>
				<input
					type="checkbox"
					checked={confirmed}
					disabled={empty}
					onChange={onToggleConfirm}
					aria-label={__('Mark complete', 'gem-multilingual')}
					className="gemml-m-0 gemml-h-4 gemml-w-4 gemml-accent-green-500"
				/>
				<span className="lg:gemml-hidden">{__('Mark complete', 'gem-multilingual')}</span>
			</label>

			{/* Source: same box metrics as the field so the text lines up. */}
			<div className="gemml-relative gemml-min-h-[2.5rem] gemml-rounded-md gemml-border gemml-border-solid gemml-border-transparent gemml-bg-body gemml-py-2 gemml-pl-3 gemml-pr-11 gemml-text-sm gemml-leading-relaxed gemml-text-label">
				{renderSource(seg.core, tokens)}
				<button
					type="button"
					title={__('Copy source into the translation', 'gem-multilingual')}
					aria-label={__('Copy source into the translation', 'gem-multilingual')}
					onClick={() => onChange(seg.core)}
					className="gemml-bare gemml-absolute gemml-right-1.5 gemml-top-1.5 gemml-inline-flex gemml-h-7 gemml-w-7 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-p-0 gemml-text-description hover:gemml-border-primary hover:gemml-text-primary"
				>
					<Icon name="copy" size={14} />
				</button>
			</div>

			<div>
				<TokenField
					value={draft}
					tokens={tokens}
					toolbarRef={insertRef}
					singleLine={false}
					onChange={onChange}
				/>

				{mismatch && (
					<div className="gemml-mt-1 gemml-text-xs gemml-text-amber-700">
						{sprintf(
							/* translators: 1: source token count, 2: translation token count. */
							__(
								'Formatting mismatch — source has %1$d tags, translation has %2$d.',
								'gem-multilingual'
							),
							srcTokens,
							dstTokens
						)}
					</div>
				)}
			</div>
		</div>
	);
}

/**
 * Render tokenised source text as read-only nodes: `{N}` tokens become styled
 * chips.
 */
function renderSource(text, tokens) {
	const parts = String(text).split(/(\{\d+\})/g);
	return parts.map((part, i) => {
		if (!part) return null;
		const m = part.match(/^\{(\d+)\}$/);
		if (m) {
			const meta = describeToken(m[1], tokens[m[1]]);
			return (
				<span
					key={i}
					title={`${meta.label} — ${meta.raw}`}
					className="gemml-tok gemml-mx-0.5 gemml-inline-flex gemml-items-center gemml-rounded gemml-bg-indigo-100 gemml-px-1 gemml-text-xs gemml-font-semibold gemml-text-indigo-700"
				>
					{meta.glyph}
				</span>
			);
		}
		return <span key={i}>{part}</span>;
	});
}
