import { useEffect, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Card from '../../components/Card';
import Button from '../../components/Button';
import { Field, TextInput, TextArea } from '../../components/Input';
import { useArchives, useSaveArchiveTranslation } from '../../hooks/useArchives';
import { formatErrorMessage } from '../../lib/format';

/** Title and description of one post type archive, source left, translation right. */
function ArchiveRow({ row, lang, onNotify }) {
	const save = useSaveArchiveTranslation();
	const stored = row.translations?.[lang];
	const [form, setForm] = useState({ title: '', description: '' });

	useEffect(() => {
		setForm({ title: stored?.title ?? '', description: stored?.description ?? '' });
	}, [stored?.title, stored?.description, lang]);

	const changed = form.title !== (stored?.title ?? '') || form.description !== (stored?.description ?? '');

	const submit = async (e) => {
		e.preventDefault();
		try {
			await save.mutateAsync({ postType: row.post_type, lang, payload: form });
			onNotify({ tone: 'success', message: __('Archive translation saved.', 'gemtranslate') });
		} catch (err) {
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<form onSubmit={submit} className="gtrans-rounded-md gtrans-border gtrans-border-line gtrans-p-3">
			<div className="gtrans-mb-2 gtrans-flex gtrans-flex-wrap gtrans-items-center gtrans-justify-between gtrans-gap-2 gtrans-text-xs">
				<a href={row.url} target="_blank" rel="noreferrer">{row.url}</a>
				<Button type="submit" size="sm" loading={save.isPending} disabled={!changed}>
					{__('Save', 'gemtranslate')}
				</Button>
			</div>
			<div className="gtrans-grid gtrans-grid-cols-1 gtrans-gap-3 lg:gtrans-grid-cols-2">
				<Field label={__('Title', 'gemtranslate')}>
					<TextInput value={row.title} readOnly />
				</Field>
				<Field label={sprintf(/* translators: %s: language code. */ __('Title — %s', 'gemtranslate'), lang)}>
					<TextInput value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
				</Field>
				<Field label={__('Description', 'gemtranslate')}>
					<TextArea rows={3} value={row.description} readOnly />
				</Field>
				<Field label={sprintf(/* translators: %s: language code. */ __('Description — %s', 'gemtranslate'), lang)}>
					<TextArea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
				</Field>
			</div>
		</form>
	);
}

/** Archive headings of the post types a page template renders. */
export default function ArchiveFields({ postTypes, lang, onNotify }) {
	const archives = useArchives();
	const rows = (archives.data || []).filter((r) => postTypes.includes(r.post_type));

	if (!lang || rows.length === 0) return null;

	return (
		<Card title={__('Archive title and description', 'gemtranslate')}>
			<div className="gtrans-flex gtrans-flex-col gtrans-gap-3">
				{rows.map((row) => (
					<ArchiveRow key={row.post_type} row={row} lang={lang} onNotify={onNotify} />
				))}
			</div>
		</Card>
	);
}
