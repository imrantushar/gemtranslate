import { useEffect, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import { Panel } from '../../components/SidebarLayout';
import Modal from '../../components/Modal';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { Field, TextInput, TextArea } from '../../components/Input';
import { Select } from '../../components/ui/Select';
import { PageSkeleton, TableSkeleton } from '../../components/Skeleton';
import { useArchives, useSaveArchiveTranslation } from '../../hooks/useArchives';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';

// The select menu is portalled to <body>; lift it above the modal overlay.
const modalSelectStyles = {
	menuPortal: (base) => ({ ...base, zIndex: 100001 }),
};

export default function ArchivesPage() {
	const langs = useLanguages();
	const nonDefault = (langs.data || []).filter((l) => !l.is_default);
	const defaultLang = (langs.data || []).find((l) => l.is_default);

	const archives = useArchives();
	const save = useSaveArchiveTranslation();
	const [postType, setPostType] = useState(null);
	const [selectedLang, setSelectedLang] = useState('');
	const [form, setForm] = useState({ title: '', description: '' });
	const [toast, setToast] = useState(null);

	const rows = archives.data || [];
	const selected = rows.find((r) => r.post_type === postType);

	useEffect(() => {
		if (!nonDefault.length || selectedLang) return;
		setSelectedLang(nonDefault[0].code);
	}, [nonDefault, selectedLang]);

	useEffect(() => {
		const row = selected?.translations?.[selectedLang];
		setForm({ title: row?.title ?? '', description: row?.description ?? '' });
	}, [selected, selectedLang]);

	const submit = async (e) => {
		e?.preventDefault();
		try {
			await save.mutateAsync({ postType, lang: selectedLang, payload: form });
			setToast({ tone: 'success', message: __('Archive translation saved.', 'gemtranslate') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	if (langs.isLoading) return <PageSkeleton />;

	const columns = [__('Title', 'gemtranslate'), __('URL', 'gemtranslate')];

	return (
		<>
			<Panel
				title={__('Archives', 'gemtranslate')}
				description={__('Translate the title and description of custom post type archive pages.', 'gemtranslate')}
			>
				{archives.isLoading ? (
					<TableSkeleton />
				) : rows.length === 0 ? (
					<Table.Empty columns={[...columns, '']}>
						{__('No post type on this site has an archive page.', 'gemtranslate')}
					</Table.Empty>
				) : (
					<Table.Root>
						<Table.Header>
							<Table.Row>
								{columns.map((c) => (
									<Table.ColumnHeader key={c}>{c}</Table.ColumnHeader>
								))}
								{nonDefault.map((l) => (
									<Table.ColumnHeader key={l.code}>{l.code.toUpperCase()}</Table.ColumnHeader>
								))}
								<Table.ColumnHeader />
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{rows.map((row) => (
								<Table.Row key={row.post_type}>
									<Table.Cell className="gtrans-font-medium">{row.title}</Table.Cell>
									<Table.Cell className="gtrans-text-muted">
										<a href={row.url} target="_blank" rel="noreferrer">{row.url}</a>
									</Table.Cell>
									{nonDefault.map((l) => (
										<Table.Cell key={l.code}>
											{row.translations?.[l.code] ? (
												<StatusPill tone="translated">✓</StatusPill>
											) : (
												<StatusPill tone="none">—</StatusPill>
											)}
										</Table.Cell>
									))}
									<Table.Cell className="gtrans-text-right">
										<Button size="sm" disabled={!nonDefault.length} onClick={() => setPostType(row.post_type)}>
											{__('Translate', 'gemtranslate')}
										</Button>
									</Table.Cell>
								</Table.Row>
							))}
						</Table.Body>
					</Table.Root>
				)}
			</Panel>

			{selected && (
				<Modal
					open
					onClose={() => setPostType(null)}
					size="lg"
					title={sprintf(/* translators: %s: archive title. */ __('Translate “%s”', 'gemtranslate'), selected.title)}
					footer={
						<>
							<Button variant="secondary" onClick={() => setPostType(null)}>
								{__('Close', 'gemtranslate')}
							</Button>
							<Button loading={save.isPending} onClick={submit}>
								{__('Save translation', 'gemtranslate')}
							</Button>
						</>
					}
				>
					<form onSubmit={submit} className="gtrans-grid gtrans-grid-cols-1 gtrans-gap-6 md:gtrans-grid-cols-2">
						<div className="gtrans-flex gtrans-flex-col gtrans-gap-3">
							<h4 className="gtrans-m-0 gtrans-flex gtrans-h-9 gtrans-items-center gtrans-text-sm gtrans-font-semibold gtrans-text-ink">
								{sprintf(/* translators: %s: lang code. */ __('Source — %s', 'gemtranslate'), defaultLang?.code || '')}
							</h4>
							<Field label={__('Title', 'gemtranslate')}>
								<TextInput value={selected.title} readOnly />
							</Field>
							<Field label={__('Description', 'gemtranslate')}>
								<TextArea rows={5} value={selected.description} readOnly />
							</Field>
						</div>

						<div className="gtrans-flex gtrans-flex-col gtrans-gap-3">
							<div className="gtrans-flex gtrans-h-9 gtrans-items-center gtrans-justify-between gtrans-gap-3">
								<h4 className="gtrans-m-0 gtrans-whitespace-nowrap gtrans-text-sm gtrans-font-semibold gtrans-text-ink">
									{sprintf(/* translators: %s: lang code. */ __('Translation — %s', 'gemtranslate'), selectedLang)}
								</h4>
								<Select styles={modalSelectStyles} className="gtrans-w-40" value={selectedLang} onChange={(e) => setSelectedLang(e.target.value)}>
									{nonDefault.map((l) => (
										<option key={l.code} value={l.code}>{l.name}</option>
									))}
								</Select>
							</div>
							<Field label={__('Title', 'gemtranslate')}>
								<TextInput value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
							</Field>
							<Field label={__('Description', 'gemtranslate')}>
								<TextArea rows={5} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
							</Field>
						</div>
					</form>
				</Modal>
			)}

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
