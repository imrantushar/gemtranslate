import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import Pagination from '../../components/Pagination';
import Toast from '../../components/Toast';
import { TextInput } from '../../components/Input';
import { Select } from '../../components/ui/Select';
import { PageSkeleton, TableSkeleton } from '../../components/Skeleton';
import { api, unwrap } from '../../lib/api';
import { useGetMenuItemsQuery, useSaveMenuItemMutation } from '../../lib/gemmlApi';
import { setMenuPage, setMenuPerPage } from '../../lib/store';
import { useQuery } from '@tanstack/react-query';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';

function useMenus() {
	return useQuery({
		queryKey: ['menus'],
		queryFn: async () => unwrap(await api.get('menus')) || [],
	});
}

export default function MenusPage() {
	const langs = useLanguages();
	const nonDefault = (langs.data || []).filter((l) => !l.is_default && l.active);
	const menus = useMenus();
	const [selectedMenu, setSelectedMenu] = useState('');
	const [selectedLang, setSelectedLang] = useState('');
	const dispatch = useDispatch();
	const { page, perPage } = useSelector((state) => state.menuItemsList);
	const items = useGetMenuItemsQuery({ menuId: selectedMenu, page, per_page: perPage }, { skip: !selectedMenu });
	const [saveItem, saveState] = useSaveMenuItemMutation();
	const rows = items.data?.rows || [];
	const total = items.data?.meta?.total || 0;
	const currentPage = items.data?.meta?.page || page;
	const [drafts, setDrafts] = useState({});
	const [toast, setToast] = useState(null);

	useEffect(() => {
		if (!selectedMenu && menus.data?.length) setSelectedMenu(String(menus.data[0].id));
		if (!selectedLang && nonDefault.length) setSelectedLang(nonDefault[0].code);
	}, [menus.data, nonDefault, selectedMenu, selectedLang]);

	if (menus.isLoading || langs.isLoading) return <PageSkeleton />;

	const onSave = async (item) => {
		const draft = drafts[item.id] || {};
		try {
			await saveItem({
				itemId: item.id,
				lang: selectedLang,
				payload: {
					title: draft.title ?? item.translations?.[selectedLang]?.title ?? '',
					url_override: draft.url_override ?? item.translations?.[selectedLang]?.url_override ?? '',
				},
			}).unwrap();
			setDrafts((d) => { const n = { ...d }; delete n[item.id]; return n; });
			setToast({ tone: 'success', message: __('Menu item saved.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<PageHeader
				title={__('Menus', 'gem-multilingual')}
				description={__('Translate WordPress nav menu items per language.', 'gem-multilingual')}
				actions={
					<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-end gemml-gap-3">
						<label className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-xs gemml-text-muted">
							{__('Menu', 'gem-multilingual')}
							<Select
								className="gemml-min-w-[180px]"
								value={selectedMenu}
								onChange={(e) => {
									setSelectedMenu(e.target.value);
									dispatch(setMenuPage(1));
								}}
							>
								{(menus.data || []).map((m) => (
									<option key={m.id} value={m.id}>{m.name}</option>
								))}
							</Select>
						</label>
						<label className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-xs gemml-text-muted">
							{__('Language', 'gem-multilingual')}
							<Select
								className="gemml-min-w-[160px]"
								value={selectedLang}
								onChange={(e) => setSelectedLang(e.target.value)}
							>
								{nonDefault.map((l) => (
									<option key={l.code} value={l.code}>{l.name}</option>
								))}
							</Select>
						</label>
					</div>
				}
			/>

			<Card table>
				{items.isLoading ? (
					<TableSkeleton />
				) : rows.length === 0 ? (
					<Table.Empty columns={[__('Original', 'gem-multilingual'), __('Translation', 'gem-multilingual'), __('URL override', 'gem-multilingual'), '']}>
						{__('No menu items.', 'gem-multilingual')}
					</Table.Empty>
				) : (
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.ColumnHeader>{__('Original', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>
									{sprintf(/* translators: %s: language code. */ __('Translation (%s)', 'gem-multilingual'), selectedLang)}
								</Table.ColumnHeader>
								<Table.ColumnHeader>{__('URL override', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader className="gemml-w-24" />
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{rows.map((item) => {
								const tr = item.translations?.[selectedLang] || {};
								const draft = drafts[item.id] || {};
								return (
									<Table.Row key={item.id}>
										<Table.Cell>
											<div className="gemml-font-medium">{item.title}</div>
											<div className="gemml-text-xs gemml-text-muted">{item.url}</div>
										</Table.Cell>
										<Table.Cell>
											<TextInput
												value={draft.title ?? tr.title ?? ''}
												onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: { ...(d[item.id] || {}), title: e.target.value } }))}
											/>
										</Table.Cell>
										<Table.Cell>
											<TextInput
												value={draft.url_override ?? tr.url_override ?? ''}
												onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: { ...(d[item.id] || {}), url_override: e.target.value } }))}
											/>
										</Table.Cell>
										<Table.Cell className="gemml-text-right">
											<Button size="sm" onClick={() => onSave(item)} loading={saveState.isLoading}>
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
					total={total}
					shown={rows.length}
					page={currentPage}
					perPage={perPage}
					onPage={(p) => dispatch(setMenuPage(p))}
					onPerPage={(n) => dispatch(setMenuPerPage(n))}
				/>
			</Card>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
