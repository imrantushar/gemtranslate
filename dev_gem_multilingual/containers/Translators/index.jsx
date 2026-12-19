import { useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import SearchBox from '../../components/SearchBox';
import StatusTabs from '../../components/StatusTabs';

import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { PageSkeleton } from '../../components/Skeleton';
import { Checkbox } from '../../components/Input';
import { useTranslators, useSaveTranslatorLanguages } from '../../hooks/useTranslators';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';

export default function TranslatorsPage() {
	const list = useTranslators();
	const langs = useLanguages();
	const save = useSaveTranslatorLanguages();
	const [drafts, setDrafts] = useState({});
	const [toast, setToast] = useState(null);
	const [query, setQuery] = useState('');
	const nonDefault = (langs.data || []).filter((l) => !l.is_default);

	useEffect(() => {
		if (!list.data) return;
		const init = {};
		list.data.forEach((u) => { init[u.id] = u.languages || []; });
		setDrafts(init);
	}, [list.data]);

	if (list.isLoading || langs.isLoading) return <PageSkeleton />;

	const toggle = (userId, code) =>
		setDrafts((d) => {
			const cur = d[userId] || [];
			return { ...d, [userId]: cur.includes(code) ? cur.filter((x) => x !== code) : [...cur, code] };
		});

	const onSave = async (userId) => {
		try {
			await save.mutateAsync({ userId, languages: drafts[userId] || [] });
			setToast({ tone: 'success', message: __('Contributor languages saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<PageHeader
				title={__('Translators', 'gem-multilingual')}
				description={__('Users with the translate capability. Assign each user to specific languages, or leave empty for unrestricted access.', 'gem-multilingual')}
				actions={
					<SearchBox value={query} placeholder={__('Search users…', 'gem-multilingual')} onSearch={setQuery} />
				}
			/>

			<Card table>
				{list.data.length === 0 ? (
					<Table.Empty columns={[__('User', 'gem-multilingual'), __('Roles', 'gem-multilingual'), __('Languages', 'gem-multilingual'), '']}>
						{__('No users with translator access. Edit users and assign them the Translator role or grant the gemml_translate_content capability.', 'gem-multilingual')}
					</Table.Empty>
				) : (
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.ColumnHeader>{__('User', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Roles', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Languages', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader />
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{list.data.filter((u) => !query || `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase())).map((u) => {
								const picked = drafts[u.id] || [];
								return (
									<Table.Row key={u.id} className="gemml-align-top">
										<Table.Cell>
											<div className="gemml-font-medium">{u.name}</div>
											<div className="gemml-text-xs gemml-text-muted">{u.email}</div>
										</Table.Cell>
										<Table.Cell className="gemml-text-xs gemml-text-muted">
											{u.roles.join(', ')}
										</Table.Cell>
										<Table.Cell>
											<div className="gemml-flex gemml-flex-wrap gemml-gap-2">
												{nonDefault.map((l) => (
													<Checkbox
														key={l.code}
														label={`${l.name} (${l.code})`}
														checked={picked.includes(l.code)}
														onChange={() => toggle(u.id, l.code)}
													/>
												))}
											</div>
											{picked.length === 0 && (
												<div className="gemml-mt-2"><StatusPill>{__('Unrestricted', 'gem-multilingual')}</StatusPill></div>
											)}
										</Table.Cell>
										<Table.Cell className="gemml-text-right">
											<Button size="sm" onClick={() => onSave(u.id)} loading={save.isPending}>
												{__('Save', 'gem-multilingual')}
											</Button>
										</Table.Cell>
									</Table.Row>
								);
							})}
						</Table.Body>
					</Table.Root>
				)}
			</Card>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
