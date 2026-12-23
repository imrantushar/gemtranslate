import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { __, sprintf } from '@wordpress/i18n';

import SidebarLayout, { SidebarNav, Panel } from '../../components/SidebarLayout';
import { useSubmenus } from '../../components/nav';
import Modal from '../../components/Modal';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import SearchBox from '../../components/SearchBox';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { Field, TextInput, TextArea } from '../../components/Input';
import { Select } from '../../components/ui/Select';
import { PageSkeleton, TableSkeleton } from '../../components/Skeleton';
import { useTerms, useTermTranslations, useSaveTermTranslation } from '../../hooks/useTerms';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';

// The select menu is portalled to <body>; lift it above the modal overlay.
const modalSelectStyles = {
	menuPortal: (base) => ({ ...base, zIndex: 100001 }),
};

export default function TermsPage() {
	const langs = useLanguages();
	const nonDefault = (langs.data || []).filter((l) => !l.is_default);
	const defaultLang = (langs.data || []).find((l) => l.is_default);

	// Taxonomy is chosen from the sidebar submenu (?tax=post_tag).
	const [params, setParams] = useSearchParams();
	const { taxonomies } = useSubmenus();
	const taxonomy = params.get('tax') || 'category';
	const [filters, setFilters] = useState({ search: '', per_page: 100 });
	const [selectedTerm, setSelectedTerm] = useState(null);
	const [selectedLang, setSelectedLang] = useState('');
	const [form, setForm] = useState({ name: '', description: '', slug: '' });
	const [toast, setToast] = useState(null);

	const terms = useTerms({ ...filters, taxonomy });
	const detail = useTermTranslations(selectedTerm);
	const save = useSaveTermTranslation();

	useEffect(() => {
		setSelectedTerm(null);
	}, [taxonomy]);

	useEffect(() => {
		if (!nonDefault.length || selectedLang) return;
		setSelectedLang(nonDefault[0].code);
	}, [nonDefault, selectedLang]);

	useEffect(() => {
		if (!detail.data) return;
		const row = (detail.data.translations || []).find((t) => t.language.code === selectedLang);
		setForm({
			name: row?.translation?.name ?? '',
			description: row?.translation?.description ?? '',
			slug: row?.translation?.slug ?? '',
		});
	}, [detail.data, selectedLang]);

	const submit = async (e) => {
		e?.preventDefault();
		try {
			await save.mutateAsync({ termId: selectedTerm, lang: selectedLang, payload: form });
			setToast({ tone: 'success', message: __('Term translation saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	if (langs.isLoading) return <PageSkeleton />;

	return (
		<>
			<SidebarLayout
				nav={
					<SidebarNav
						label={__('Taxonomies', 'gem-multilingual')}
						items={taxonomies}
						active={taxonomy}
						onSelect={(key) => setParams({ tax: key })}
					/>
				}
			>
			<Panel
				title={taxonomies.find((t) => t.key === taxonomy)?.label || __('Taxonomies', 'gem-multilingual')}
				description={__('Translate categories, tags, and other taxonomy terms.', 'gem-multilingual')}
				actions={
					<SearchBox
						value={filters.search}
						placeholder={__('Search terms…', 'gem-multilingual')}
						onSearch={(search) => setFilters((f) => ({ ...f, search }))}
					/>
				}
			>
				{terms.isLoading ? (
					<TableSkeleton />
				) : (terms.data?.rows || []).length === 0 ? (
					<Table.Empty columns={[__('Name', 'gem-multilingual'), __('Slug', 'gem-multilingual'), __('Count', 'gem-multilingual'), '']}>
						{__('No terms found.', 'gem-multilingual')}
					</Table.Empty>
				) : (
					<>
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.ColumnHeader>{__('Name', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Slug', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Count', 'gem-multilingual')}</Table.ColumnHeader>
								{nonDefault.map((l) => (
									<Table.ColumnHeader key={l.code}>{l.code.toUpperCase()}</Table.ColumnHeader>
								))}
								<Table.ColumnHeader />
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{(terms.data?.rows || []).map((row) => (
								<Table.Row key={row.id}>
									<Table.Cell className="gemml-font-medium">{row.name}</Table.Cell>
									<Table.Cell className="gemml-text-muted"><code>{row.slug}</code></Table.Cell>
									<Table.Cell className="gemml-text-muted">{row.count}</Table.Cell>
									{nonDefault.map((l) => (
										<Table.Cell key={l.code}>
											{row.translations_status?.[l.code] ? (
												<StatusPill tone="translated">✓</StatusPill>
											) : (
												<StatusPill tone="none">—</StatusPill>
											)}
										</Table.Cell>
									))}
									<Table.Cell className="gemml-text-right">
										<Button size="sm" onClick={() => setSelectedTerm(row.id)}>
											{__('Translate', 'gem-multilingual')}
										</Button>
									</Table.Cell>
								</Table.Row>
							))}
						</Table.Body>
					</Table.Root>
					<Table.Footer>
						<span className="gemml-text-muted">
							{sprintf(__('Showing result %1$d out of %2$d', 'gem-multilingual'), terms.data.rows.length, terms.data.rows.length)}
						</span>
					</Table.Footer>
					</>
				)}
			</Panel>
			</SidebarLayout>

			{selectedTerm && (
				<Modal
					open
					onClose={() => setSelectedTerm(null)}
					size="lg"
					title={
						detail.data
							? sprintf(/* translators: %s: term name. */ __('Translate “%s”', 'gem-multilingual'), detail.data.term.name)
							: __('Translate term', 'gem-multilingual')
					}
					footer={
						<>
							<Button variant="secondary" onClick={() => setSelectedTerm(null)}>
								{__('Close', 'gem-multilingual')}
							</Button>
							<Button loading={save.isPending} disabled={!detail.data} onClick={submit}>
								{__('Save translation', 'gem-multilingual')}
							</Button>
						</>
					}
				>
					{!detail.data ? (
						<p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('Loading…', 'gem-multilingual')}</p>
					) : (
						<form onSubmit={submit} className="gemml-grid gemml-grid-cols-1 gemml-gap-6 md:gemml-grid-cols-2">
							<div className="gemml-flex gemml-flex-col gemml-gap-3">
								<h4 className="gemml-m-0 gemml-flex gemml-h-9 gemml-items-center gemml-text-sm gemml-font-semibold gemml-text-ink">
									{sprintf(/* translators: %s: lang code. */ __('Source — %s', 'gem-multilingual'), defaultLang?.code || '')}
								</h4>
								<Field label={__('Name', 'gem-multilingual')}>
									<TextInput value={detail.data.term.name} readOnly />
								</Field>
								<Field label={__('Slug', 'gem-multilingual')}>
									<TextInput value={detail.data.term.slug} readOnly />
								</Field>
								<Field label={__('Description', 'gem-multilingual')}>
									<TextArea rows={5} value={detail.data.term.description || ''} readOnly />
								</Field>
							</div>

							<div className="gemml-flex gemml-flex-col gemml-gap-3">
								<div className="gemml-flex gemml-h-9 gemml-items-center gemml-justify-between gemml-gap-3">
									<h4 className="gemml-m-0 gemml-whitespace-nowrap gemml-text-sm gemml-font-semibold gemml-text-ink">
										{sprintf(/* translators: %s: lang code. */ __('Translation — %s', 'gem-multilingual'), selectedLang)}
									</h4>
									<Select styles={modalSelectStyles} className="gemml-w-40" value={selectedLang} onChange={(e) => setSelectedLang(e.target.value)}>
										{nonDefault.map((l) => (
											<option key={l.code} value={l.code}>{l.name}</option>
										))}
									</Select>
								</div>
								<Field label={__('Name', 'gem-multilingual')}>
									<TextInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
								</Field>
								<Field label={__('Slug', 'gem-multilingual')}>
									<TextInput value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} />
								</Field>
								<Field label={__('Description', 'gem-multilingual')}>
									<TextArea rows={5} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
								</Field>
							</div>
						</form>
					)}
				</Modal>
			)}

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
