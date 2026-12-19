import { useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import Button from '../../components/Button';
import OptionMenu from '../../components/OptionMenu';
import SearchBox from '../../components/SearchBox';
import StatusTabs from '../../components/StatusTabs';

import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { PageSkeleton } from '../../components/Skeleton';
import { Table } from '../../components/ui/Table';
import {
	useLanguages,
	useCreateLanguage,
	useUpdateLanguage,
	useDeleteLanguage,
	useSetDefaultLanguage,
} from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';
import LanguageForm from './LanguageForm';

export default function LanguagesPage() {
	const languages = useLanguages();
	const create = useCreateLanguage();
	const update = useUpdateLanguage();
	const remove = useDeleteLanguage();
	const setDefault = useSetDefaultLanguage();

	const [tab, setTab] = useState('all');
	const [query, setQuery] = useState('');
	const [modalOpen, setModalOpen] = useState(false);
	const [editing, setEditing] = useState(null);
	const [toast, setToast] = useState(null);

	const openCreate = () => {
		setEditing(null);
		setModalOpen(true);
	};
	const openEdit = (lang) => {
		setEditing(lang);
		setModalOpen(true);
	};
	const close = () => setModalOpen(false);

	const submit = async (values) => {
		try {
			if (editing) {
				await update.mutateAsync({ code: editing.code, ...values });
				setToast({ tone: 'success', message: __('Language updated.', 'gem-multilingual') });
			} else {
				await create.mutateAsync(values);
				setToast({ tone: 'success', message: __('Language added.', 'gem-multilingual') });
			}
			close();
		} catch (e) {
			setToast({ tone: 'error', message: formatErrorMessage(e) });
		}
	};

	const onDelete = async (lang) => {
		const confirmMsg = sprintf(
			/* translators: %s: language name. */
			__('Delete %s? This will remove all of its translations.', 'gem-multilingual'),
			lang.name
		);
		if (!window.confirm(confirmMsg)) return;
		try {
			await remove.mutateAsync(lang.code);
			setToast({ tone: 'success', message: __('Language deleted.', 'gem-multilingual') });
		} catch (e) {
			setToast({ tone: 'error', message: formatErrorMessage(e) });
		}
	};

	const onMakeDefault = async (lang) => {
		try {
			await setDefault.mutateAsync(lang.code);
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: %s: language name. */
					__('%s is now the default.', 'gem-multilingual'),
					lang.name
				),
			});
		} catch (e) {
			setToast({ tone: 'error', message: formatErrorMessage(e) });
		}
	};

	const all = languages.data || [];
	const needle = query.trim().toLowerCase();
	const visible = all.filter((l) => {
		if (tab === 'active' && !l.active) return false;
		if (tab === 'inactive' && l.active) return false;
		return !needle || [l.name, l.native_name, l.code, l.locale].some((v) => String(v || '').toLowerCase().includes(needle));
	});

	if (languages.isLoading) {
		return <PageSkeleton />;
	}

	return (
		<>
			<PageHeader
				title={__('Languages', 'gem-multilingual')}
				description={__('Manage the languages your site supports.', 'gem-multilingual')}
				actions={<Button onClick={openCreate}>{__('Add language', 'gem-multilingual')}</Button>}
			/>

			<Card table>
				<Table.Toolbar variant="tabs">
					<StatusTabs
						value={tab}
						onChange={setTab}
						tabs={[
							{ value: 'all', label: __('All', 'gem-multilingual'), count: all.length },
							{ value: 'active', label: __('Active', 'gem-multilingual'), count: all.filter((l) => l.active).length },
							{ value: 'inactive', label: __('Inactive', 'gem-multilingual'), count: all.filter((l) => !l.active).length },
						]}
					/>
					<SearchBox value={query} placeholder={__('Search languages…', 'gem-multilingual')} onSearch={setQuery} />
				</Table.Toolbar>
				<Table.ScrollArea>
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.ColumnHeader>{__('Language', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Code', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Locale', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader>{__('Status', 'gem-multilingual')}</Table.ColumnHeader>
								<Table.ColumnHeader className="gemml-text-right">{__('Actions', 'gem-multilingual')}</Table.ColumnHeader>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{visible.map((lang) => (
								<Table.Row key={lang.code}>
									<Table.Cell>
										<div className="gemml-flex gemml-items-center gemml-gap-2">
											<strong>{lang.name}</strong>
											<span className="gemml-text-xs gemml-text-muted">{lang.native_name}</span>
										</div>
									</Table.Cell>
									<Table.Cell><code>{lang.code}</code></Table.Cell>
									<Table.Cell className="gemml-text-muted">{lang.locale}</Table.Cell>
									<Table.Cell>
										{lang.is_default && <StatusPill tone="publish">{__('Default', 'gem-multilingual')}</StatusPill>}
										{!lang.is_default && lang.active && <StatusPill tone="pending">{__('Active', 'gem-multilingual')}</StatusPill>}
										{!lang.active && <StatusPill tone="draft">{__('Inactive', 'gem-multilingual')}</StatusPill>}
										{lang.is_rtl && <StatusPill>{__('RTL', 'gem-multilingual')}</StatusPill>}
									</Table.Cell>
									<Table.Cell className="gemml-text-right">
										<div className="gemml-flex gemml-justify-end">
											<OptionMenu
												label={sprintf(/* translators: %s: language name. */ __('Actions for %s', 'gem-multilingual'), lang.name)}
												options={[
													{ label: __('Edit', 'gem-multilingual'), icon: 'edit', onClick: () => openEdit(lang) },
													!lang.is_default && {
														label: __('Make default', 'gem-multilingual'),
														icon: 'star',
														hasBorder: true,
														onClick: () => onMakeDefault(lang),
													},
													!lang.is_default && {
														label: __('Delete', 'gem-multilingual'),
														icon: 'trash',
														danger: true,
														onClick: () => onDelete(lang),
													},
												]}
											/>
										</div>
									</Table.Cell>
								</Table.Row>
							))}
						</Table.Body>
					</Table.Root>
				</Table.ScrollArea>
			</Card>

			<Modal
				open={modalOpen}
				title={editing ? __('Edit language', 'gem-multilingual') : __('Add language', 'gem-multilingual')}
				onClose={close}
			>
				<LanguageForm
					initial={editing}
					onCancel={close}
					onSubmit={submit}
					busy={create.isPending || update.isPending}
				/>
			</Modal>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
