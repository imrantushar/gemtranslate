import { useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import Pagination from '../../components/Pagination';
import SearchBox from '../../components/SearchBox';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { TableSkeleton } from '../../components/Skeleton';
import { Field, TextInput, TextArea } from '../../components/Input';
import { Select } from '../../components/ui/Select';
import { useScanStrings, useSaveStringTranslation, useStringDomains, useStrings } from '../../hooks/useStrings';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage, truncate } from '../../lib/format';

export default function StringsLegacy() {
	const languages = useLanguages();
	const langs = languages.data || [];
	const nonDefault = langs.filter((l) => !l.is_default);

	const [filters, setFilters] = useState({
		page: 1,
		per_page: 50,
		search: '',
		domain: '',
		lang: nonDefault[0]?.code || '',
	});
	const strings = useStrings(filters);
	const domains = useStringDomains();
	const save = useSaveStringTranslation();
	const scan = useScanStrings();
	const [drafts, setDrafts] = useState({});
	const [toast, setToast] = useState(null);

	if (filters.lang === '' && nonDefault[0]) {
		setFilters((f) => ({ ...f, lang: nonDefault[0].code }));
	}

	const onSave = async (id) => {
		const value = drafts[id] ?? '';
		try {
			await save.mutateAsync({ id, lang: filters.lang, value, status: 'translated' });
			setToast({ tone: 'success', message: __('Translation saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const onScan = async (target) => {
		try {
			const result = await scan.mutateAsync({ target });
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: 1: file count, 2: string count. */
					__('Scanned %1$d files, found %2$d strings.', 'gem-multilingual'),
					result.files,
					result.strings
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<PageHeader
				title={__('Strings', 'gem-multilingual')}
				description={__('Translate hardcoded UI strings from your active theme and plugins.', 'gem-multilingual')}
				actions={
					<>
						<Button variant="secondary" onClick={() => onScan('active_theme')} loading={scan.isPending}>
							{__('Scan active theme', 'gem-multilingual')}
						</Button>
						<Button onClick={() => onScan('all_plugins')} loading={scan.isPending}>
							{__('Scan all plugins', 'gem-multilingual')}
						</Button>
					</>
				}
			/>

			<Card table>
				<Table.Toolbar>
					<div className="gemml-flex gemml-flex-wrap gemml-items-end gemml-gap-3">
					<div className="gemml-min-w-[160px]">
						<Field label={__('Target language', 'gem-multilingual')}>
							<Select value={filters.lang} onChange={(e) => setFilters((f) => ({ ...f, lang: e.target.value, page: 1 }))}>
								{nonDefault.map((l) => (
									<option key={l.code} value={l.code}>
										{l.name} ({l.code})
									</option>
								))}
							</Select>
						</Field>
					</div>
					<div className="gemml-min-w-[160px]">
						<Field label={__('Domain', 'gem-multilingual')}>
							<Select value={filters.domain} onChange={(e) => setFilters((f) => ({ ...f, domain: e.target.value, page: 1 }))}>
								<option value="">{__('All domains', 'gem-multilingual')}</option>
								{(domains.data || []).map((d) => (
									<option key={d} value={d}>
										{d || __('(empty)', 'gem-multilingual')}
									</option>
								))}
							</Select>
						</Field>
					</div>
					</div>
					<SearchBox
						value={filters.search}
						placeholder={__('Search source…', 'gem-multilingual')}
						onSearch={(search) => setFilters((f) => ({ ...f, search, page: 1 }))}
					/>
				</Table.Toolbar>

				{strings.isLoading ? (
					<TableSkeleton />
				) : (strings.data?.rows || []).length === 0 ? (
					<Table.Empty columns={[__('Source', 'gem-multilingual'), __('Translation', 'gem-multilingual'), __('Domain', 'gem-multilingual'), '']}>
						{__('No strings yet. Scan a theme or plugin to populate this list.', 'gem-multilingual')}
					</Table.Empty>
				) : (
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.ColumnHeader className="gemml-w-1/3">{__('Source', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>
									{sprintf(
										/* translators: %s: language code. */
										__('Translation (%s)', 'gem-multilingual'),
										filters.lang
									)}
								</Table.ColumnHeader>
								<Table.ColumnHeader className="gemml-w-32">{__('Domain', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader className="gemml-w-32" />
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{(strings.data?.rows || []).map((row) => {
								const draft = drafts[row.string_id] ?? row.translation ?? '';
								return (
									<Table.Row key={row.string_id} className="gemml-align-top">
										<Table.Cell>
											<div className="gemml-text-ink">{truncate(row.source, 240)}</div>
											{row.file_ref && (
												<div className="gemml-mt-1 gemml-text-xs gemml-text-muted"><code>{row.file_ref}</code></div>
											)}
										</Table.Cell>
										<Table.Cell>
											<TextArea
												rows={Math.min(6, Math.max(2, Math.ceil(row.source.length / 80)))}
												value={draft}
												onChange={(e) => setDrafts((d) => ({ ...d, [row.string_id]: e.target.value }))}
											/>
											{row.translation_status && (
												<div className="gemml-mt-1">
													<StatusPill tone="translated">{row.translation_status}</StatusPill>
												</div>
											)}
										</Table.Cell>
										<Table.Cell className="gemml-text-xs gemml-text-muted">{row.domain || '—'}</Table.Cell>
										<Table.Cell className="gemml-text-right">
											<Button size="sm" onClick={() => onSave(row.string_id)}>
												{__('Save', 'gem-multilingual')}
											</Button>
										</Table.Cell>
									</Table.Row>
								);
							})}
						</Table.Body>
					</Table.Root>
				)}

				<Pagination
					total={strings.data?.meta?.total || 0}
					shown={strings.data?.rows?.length || 0}
					page={filters.page}
					perPage={filters.per_page}
					onPage={(page) => setFilters((f) => ({ ...f, page }))}
					onPerPage={(per_page) => setFilters((f) => ({ ...f, per_page, page: 1 }))}
				/>
			</Card>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
