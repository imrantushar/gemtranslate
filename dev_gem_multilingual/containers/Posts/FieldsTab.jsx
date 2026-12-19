import { useEffect, useMemo, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import { Field, TextArea, TextInput } from '../../components/Input';
import { FormSkeleton } from '../../components/Skeleton';
import { usePostFields, useSavePostFields } from '../../hooks/usePostFields';
import { formatErrorMessage } from '../../lib/format';
import { PageAiButton } from './PageAiModal';
import ImageRow, { hasText } from './ImageRow';

/**
 * String-only editor. Each row shows the translator-facing TOKENISED text:
 * block wrappers stripped, inline tags (`<strong>`, `<a>`, …) replaced by
 * numbered placeholders `{1}`, `{2}`, … A small legend below each row maps
 * each `{N}` back to the original tag so the translator knows what they
 * represent.
 *
 * Layout edits to the source self-heal: the wrapper template + token map are
 * recomputed from live source on every render, so attribute/whitespace drift
 * doesn't break translation bindings.
 */
export default function FieldsTab({ postId, pageTitle = '', slug = '', sourceLang, targetLang, country = '' }) {
	const data = usePostFields(postId, targetLang, country);
	const save = useSavePostFields();
	const [drafts, setDrafts] = useState({});
	const [toast, setToast] = useState(null);

	useEffect(() => {
		if (!data.data) return;
		const init = {};
		(data.data.fields || []).forEach((f) => { init[f.path] = f.translation; });
		setDrafts(init);
	}, [data.data, targetLang, country]);

	if (data.isLoading) return <FormSkeleton />;
	if (!data.data) return null;

	const set = (path, value) => setDrafts((d) => ({ ...d, [path]: value }));

	const submit = async (e) => {
		e.preventDefault();
		const fields = (data.data.fields || []).map((f) => ({
			path: f.path,
			source: f.source,
			value: drafts[f.path] ?? '',
		}));
		try {
			await save.mutateAsync({ postId, lang: targetLang, country, fields });
			setToast({ tone: 'success', message: __('Translations saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const labelFor = (f) => {
		if (f.kind === 'image') return __('Image', 'gem-multilingual');
		if (f.path === 'title') return __('Title', 'gem-multilingual');
		if (f.path === 'excerpt') return __('Excerpt', 'gem-multilingual');
		if (f.path === 'body') return __('Body (classic)', 'gem-multilingual');
		return f.block + (f.kind === 'attr' ? ` · ${f.attr}` : '');
	};

	return (
		<>
			<Card title={__('String-only translation', 'gem-multilingual')}>
				<p className="gemml-mb-3 gemml-text-xs gemml-text-muted">
					{__(
						'Translate text only — block wrappers and inline tags are protected. Use {1} {2} placeholders for bold/links/etc; the legend under each field shows what each token means.',
						'gem-multilingual'
					)}
				</p>
				<div className="gemml-mb-3 gemml-flex gemml-justify-end">
						<PageAiButton
							items={(data.data.fields || []).filter((f) => f.kind !== 'image' && hasText(f.source)).map((f) => ({ key: f.path, source: f.source, context: labelFor(f) }))}
							drafts={drafts}
							pageTitle={pageTitle}
							slug={slug}
							sourceLang={sourceLang}
							targetLang={targetLang}
							onApply={(map) => setDrafts((d) => ({ ...d, ...map }))}
							onNotify={setToast}
						/>
					</div>
					<form onSubmit={submit} className="gemml-flex gemml-flex-col gemml-gap-4">
					{(data.data.fields || [])
						.filter((f) => f.kind === 'image' || hasText(f.source))
						.map((f) =>
							f.kind === 'image' ? (
								<ImageRow
									key={f.path}
									label={labelFor(f)}
									type={f.block}
									source={f.source}
									draft={drafts[f.path] ?? ''}
									onChange={(v) => set(f.path, v)}
									onNotify={setToast}
								/>
							) : (
						<FieldRow
							key={f.path}
							field={f}
							label={labelFor(f)}
							draft={drafts[f.path] ?? ''}
							onChange={(v) => set(f.path, v)}
						/>
							)
						)}
					<div className="gemml-mt-2 gemml-flex gemml-justify-end">
						<Button type="submit" loading={save.isPending}>{__('Save translations', 'gem-multilingual')}</Button>
					</div>
				</form>
			</Card>
			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

/** One row: source on the left, translation on the right, legend underneath. */
function FieldRow({ field, label, draft, onChange }) {
	const tokens = field.tokens || {};
	const tokenNumbers = Object.keys(tokens);
	const sourceTokenCount = countPlaceholders(field.source);
	const draftTokenCount = countPlaceholders(draft);
	const isSingleLine = field.kind === 'attr' || field.path === 'title' || field.path === 'excerpt';

	const mismatch = draft && draftTokenCount !== sourceTokenCount;

	return (
		<div className="gemml-rounded-md gemml-border gemml-border-line gemml-p-3">
			<div className="gemml-mb-2 gemml-text-xs gemml-text-muted">
				<code>{label}</code>
			</div>
			<div className="gemml-grid gemml-grid-cols-1 lg:gemml-grid-cols-2 gemml-gap-3">
				<Field label={__('Source', 'gem-multilingual')}>
					{isSingleLine ? (
						<TextInput value={field.source} readOnly />
					) : (
						<TextArea rows={5} value={field.source} readOnly />
					)}
				</Field>
				<Field label={__('Translation', 'gem-multilingual')}>
					{isSingleLine ? (
						<TextInput value={draft} onChange={(e) => onChange(e.target.value)} />
					) : (
						<TextArea rows={5} value={draft} onChange={(e) => onChange(e.target.value)} />
					)}
				</Field>
			</div>
			{tokenNumbers.length > 0 && (
				<div className="gemml-mt-2 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1 gemml-text-xs gemml-text-muted">
					<span className="gemml-mr-1">{__('Tokens:', 'gem-multilingual')}</span>
					{tokenNumbers.map((n) => (
						<TokenChip key={n} number={n} html={tokens[n]} />
					))}
					{mismatch && (
						<span className="gemml-ml-2 gemml-rounded gemml-bg-amber-100 gemml-px-2 gemml-py-0.5 gemml-text-amber-800">
							{sprintf(
								/* translators: 1: token count in source, 2: token count in translation */
								__('Source has %1$s tokens; translation has %2$s.', 'gem-multilingual'),
								sourceTokenCount,
								draftTokenCount
							)}
						</span>
					)}
				</div>
			)}
		</div>
	);
}

function TokenChip({ number, html }) {
	const label = useMemo(() => describeToken(html), [html]);
	return (
		<span
			title={html}
			className="gemml-inline-flex gemml-items-center gemml-gap-1 gemml-rounded gemml-bg-body gemml-px-1.5 gemml-py-0.5 gemml-text-label"
		>
			<code className="gemml-text-xs">{`{${number}}`}</code>
			<span className="gemml-text-xs">= {label}</span>
		</span>
	);
}

function describeToken(html) {
	const m = String(html).match(/^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)/);
	if (!m) return html;
	const isClose = m[1] === '/';
	const tag = m[2].toLowerCase();
	const friendly = {
		strong: __('bold', 'gem-multilingual'),
		b: __('bold', 'gem-multilingual'),
		em: __('italic', 'gem-multilingual'),
		i: __('italic', 'gem-multilingual'),
		u: __('underline', 'gem-multilingual'),
		s: __('strikethrough', 'gem-multilingual'),
		code: __('code', 'gem-multilingual'),
		mark: __('highlight', 'gem-multilingual'),
		sup: __('superscript', 'gem-multilingual'),
		sub: __('subscript', 'gem-multilingual'),
		small: __('small', 'gem-multilingual'),
		a: __('link', 'gem-multilingual'),
		br: __('line break', 'gem-multilingual'),
		span: __('span', 'gem-multilingual'),
		img: __('image', 'gem-multilingual'),
		cite: __('cite', 'gem-multilingual'),
		kbd: __('keyboard', 'gem-multilingual'),
		q: __('quote', 'gem-multilingual'),
	}[tag] || tag;
	if (tag === 'br' || tag === 'img') return friendly;
	return isClose ? `/${friendly}` : friendly;
}

function countPlaceholders(s) {
	const m = String(s || '').match(/\{\d+\}/g);
	return m ? m.length : 0;
}
