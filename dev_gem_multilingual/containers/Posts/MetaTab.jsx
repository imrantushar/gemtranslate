import { useEffect, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import { Field, TextInput, TextArea } from '../../components/Input';
import { FormSkeleton } from '../../components/Skeleton';
import { usePostMetaFields, useSavePostMeta } from '../../hooks/usePostMeta';
import { formatErrorMessage } from '../../lib/format';

export default function MetaTab({ postId, targetLang }) {
	const data = usePostMetaFields(postId, targetLang);
	const save = useSavePostMeta();
	const [drafts, setDrafts] = useState({});
	const [toast, setToast] = useState(null);

	useEffect(() => {
		if (!data.data) return;
		const init = {};
		(data.data || []).forEach((f) => { init[f.key] = f.translation; });
		setDrafts(init);
	}, [data.data, targetLang]);

	if (data.isLoading) return <FormSkeleton />;

	if (!data.data || data.data.length === 0) {
		return (
			<Card>
				<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
					{__('This post has no translatable custom fields. ACF fields and any non-internal postmeta appear here automatically.', 'gem-multilingual')}
				</p>
			</Card>
		);
	}

	const set = (key, value) => setDrafts((d) => ({ ...d, [key]: value }));

	const submit = async (e) => {
		e.preventDefault();
		const fields = Object.entries(drafts).map(([key, value]) => ({ key, value }));
		try {
			await save.mutateAsync({ postId, lang: targetLang, fields });
			setToast({ tone: 'success', message: __('Meta fields saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<Card title={__('Custom fields & ACF', 'gem-multilingual')}>
				<form onSubmit={submit} className="gemml-flex gemml-flex-col gemml-gap-3">
					{data.data.map((f) => (
						<div key={f.key} className="gemml-grid gemml-grid-cols-1 lg:gemml-grid-cols-2 gemml-gap-3">
							<Field label={sprintf(/* translators: %s: field name. */ __('%s (source)', 'gem-multilingual'), f.label)} hint={<code>{f.key}</code>}>
								{f.source.length > 120 ? (
									<TextArea rows={3} value={f.source} readOnly />
								) : (
									<TextInput value={f.source} readOnly />
								)}
							</Field>
							<Field label={__('Translation', 'gem-multilingual')}>
								{f.source.length > 120 ? (
									<TextArea rows={3} value={drafts[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
								) : (
									<TextInput value={drafts[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
								)}
							</Field>
						</div>
					))}
					<div className="gemml-mt-2 gemml-flex gemml-justify-end">
						<Button type="submit" loading={save.isPending}>{__('Save fields', 'gem-multilingual')}</Button>
					</div>
				</form>
			</Card>
			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
