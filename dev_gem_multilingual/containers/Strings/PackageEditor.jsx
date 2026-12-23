import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { __, _n, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import Pagination from '../../components/Pagination';
import { Select } from '../../components/ui/Select';
import SearchBox from '../../components/SearchBox';
import StatusTabs from '../../components/StatusTabs';
import Toast from '../../components/Toast';
import TopbarActions from '../../components/TopbarActions';
import { TextArea, TextInput } from '../../components/Input';
import { PageSkeleton } from '../../components/Skeleton';
import { useStrings } from '../../hooks/useStrings';
import {
	useBulkSaveStrings,
	useExportPackage,
	usePackages,
	useScanPackage,
} from '../../hooks/usePackages';
import { downloadFiles } from '../../lib/download';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';
import AiTranslateModal from './AiTranslateModal';

// "C:\\...\\plugins\\foo\\includes\\a.php:12" -> "includes/a.php:12"
const shortRef = (ref) => {
	const norm = String(ref || '').replace(/\\/g, '/');
	const m = norm.match(/(?:plugins|themes)\/[^/]+\/(.*)$/);
	return m ? m[1] : norm;
};

export default function PackageEditor() {
	const { slug, lang } = useParams();
	const navigate = useNavigate();
	const packages = usePackages({ slug });
	const languages = useLanguages();
	const scan = useScanPackage();
	const bulkSave = useBulkSaveStrings();
	const exportPack = useExportPackage();

	const [page, setPage] = useState(1);
	const [perPage, setPerPage] = useState(50);
	const [search, setSearch] = useState('');
	const [statusFilter, setStatusFilter] = useState('all'); // all | untranslated | translated
	const [drafts, setDrafts] = useState({}); // string_id -> {value, dirty}
	const [toast, setToast] = useState(null);
	const [aiOpen, setAiOpen] = useState(false);

	const pkg = (packages.data?.rows || []).find((p) => p.slug === slug) || null;
	const targetLangs = (languages.data || []).filter((l) => !l.is_default);
	const langRow = (languages.data || []).find((l) => l.code === lang);

	const apiStatus = statusFilter === 'all' ? '' : statusFilter;
	const strings = useStrings({
		domain: pkg?.text_domain || '',
		lang,
		page,
		per_page: perPage,
		search,
		status: apiStatus,
	});

	// On data load, pre-populate drafts from existing translations so editing
	// reflects the current saved value.
	useEffect(() => {
		if (!strings.data) return;
		setDrafts((d) => {
			const next = { ...d };
			(strings.data.rows || []).forEach((row) => {
				if (next[row.string_id]) return; // preserve dirty edits across page changes
				next[row.string_id] = {
					value: row.translation || '',
					original: row.translation || '',
					dirty: false,
					status: row.translation_status || '',
				};
			});
			return next;
		});
	}, [strings.data]);

	const saveRef = useRef(null);
	useEffect(() => {
		const onKey = (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
				e.preventDefault();
				saveRef.current?.();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, []);

	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, [page]);

	if (packages.isLoading || strings.isLoading || languages.isLoading) {
		return <PageSkeleton />;
	}
	if (!pkg) {
		return (
			<>
				<PageHeader title={__('Strings', 'gem-multilingual')} />
				<Card>
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
						{__('Package not found. It may have been uninstalled.', 'gem-multilingual')}{' '}
						<Link to="/strings" className="gemml-text-primary">
							{__('← Back to plugins & themes', 'gem-multilingual')}
						</Link>
					</p>
				</Card>
			</>
		);
	}

	const rows = strings.data?.rows || [];
	const total = strings.data?.meta?.total || 0;
	const dirtyCount = Object.values(drafts).filter((d) => d.dirty).length;

	const stats = pkg.per_lang?.[lang] || { total: pkg.string_count, translated: 0, wp_org: 0, draft: 0, missing: pkg.string_count };
	const doneCount = stats.translated + stats.wp_org + stats.draft;

	const onChange = (id, value) => {
		setDrafts((d) => ({
			...d,
			[id]: { ...(d[id] || {}), value, dirty: value !== (d[id]?.original ?? '') },
		}));
	};

	const onSaveAll = async () => {
		const translations = Object.entries(drafts)
			.filter(([, d]) => d.dirty)
			.map(([id, d]) => ({
				string_id: Number(id),
				language_code: lang,
				value: d.value,
				status: 'translated',
			}));
		if (translations.length === 0) return;
		try {
			const result = await bulkSave.mutateAsync({ translations });
			setDrafts((d) => {
				const next = { ...d };
				translations.forEach((t) => {
					if (next[t.string_id]) {
						next[t.string_id] = { ...next[t.string_id], original: t.value, dirty: false, status: 'translated' };
					}
				});
				return next;
			});
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: %d: count saved. */
					__('Saved %d translations.', 'gem-multilingual'),
					result?.saved ?? translations.length
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	saveRef.current = onSaveAll;

	const onDiscard = () => {
		setDrafts((d) => {
			const next = {};
			Object.entries(d).forEach(([id, v]) => {
				next[id] = v.dirty ? { ...v, value: v.original ?? '', dirty: false } : v;
			});
			return next;
		});
	};

	const progressPct = stats.total ? Math.round((doneCount / stats.total) * 100) : 0;

	const onRescan = async () => {
		try {
			const result = await scan.mutateAsync({ slug });
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: 1: string count, 2: WP.org imports. */
					__('Re-scanned — %1$d strings, %2$d community translations imported.', 'gem-multilingual'),
					result?.string_count ?? 0,
					result?.wporg?.imported ?? 0
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const onExport = async (opts = {}) => {
		try {
			const result = await exportPack.mutateAsync({ slug, lang, ...opts });
			downloadFiles(result?.files);
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: 1: translated count, 2: downloaded file names. */
					__('Exported %1$d translations: %2$s', 'gem-multilingual'),
					result?.written ?? 0,
					(result?.files || []).map((file) => file.name).join(', ')
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const wpOrgProjectUrl = pkg.wp_org_hosted
		? (pkg.type === 'theme'
			? `https://translate.wordpress.org/projects/wp-themes/${pkg.slug}/${lang}/default/`
			: `https://translate.wordpress.org/projects/wp-plugins/${pkg.slug}/dev/${lang}/default/`)
		: '';

	return (
		<>
			<TopbarActions>
				<Button variant="secondary" onClick={() => setAiOpen(true)}>
					{__('Translate with AI', 'gem-multilingual')}
				</Button>
				<ExportMenu
					onExport={onExport}
					loading={exportPack.isPending}
					pkg={pkg}
					lang={lang}
					wpOrgProjectUrl={wpOrgProjectUrl}
				/>
				<Button
					loading={bulkSave.isPending}
					disabled={dirtyCount === 0}
					title={__('Ctrl/Cmd + S', 'gem-multilingual')}
					onClick={onSaveAll}
				>
					{dirtyCount > 0
						? sprintf(
								/* translators: %d: dirty count. */
								__('Save all (%d)', 'gem-multilingual'),
								dirtyCount
						  )
						: __('Save all', 'gem-multilingual')}
				</Button>
			</TopbarActions>

			<div className="gemml-sticky-head">
				<header className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-x-4 gemml-gap-y-2 gemml-pb-4">
					<div className="gemml-flex gemml-min-w-0 gemml-flex-col gemml-gap-1">
						<h1 className="gemml-m-0 gemml-text-xl gemml-font-semibold gemml-text-heading">
							{`${pkg.name} · ${langRow?.name || lang}`}
						</h1>
						<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3 gemml-text-sm gemml-text-description">
							<code>{pkg.text_domain}</code>
							<span className="gemml-flex gemml-items-center gemml-gap-2">
								<span
									className="gemml-block gemml-h-1.5 gemml-w-40 gemml-overflow-hidden gemml-rounded-full gemml-bg-line"
									role="progressbar"
									aria-valuenow={progressPct}
									aria-valuemin={0}
									aria-valuemax={100}
								>
									<span className="gemml-block gemml-h-full gemml-bg-primary" style={{ width: progressPct + '%' }} />
								</span>
								{sprintf(
									/* translators: 1: done count, 2: total, 3: percent. */
									__('%1$d / %2$d translated (%3$d%%)', 'gem-multilingual'),
									doneCount,
									stats.total || 0,
									progressPct
								)}
							</span>
						</div>
					</div>
					<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-end gemml-gap-4">
						<Select
							aria-label={__('Language', 'gem-multilingual')}
							className="gemml-min-w-[200px]"
							value={lang}
							onChange={(e) => navigate(`/strings/${slug}/${e.target.value}`)}
						>
							{targetLangs.map((l) => (
								<option key={l.code} value={l.code}>
									{l.name} ({l.code})
								</option>
							))}
						</Select>
					</div>
				</header>

				<div className="gemml-rounded-t-lg gemml-border gemml-border-b-0 gemml-border-edge gemml-bg-surface gemml-px-6 gemml-pt-3">
					<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-x-4 gemml-gap-y-2 gemml-border-b gemml-border-line gemml-pb-2">
						<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-x-4 gemml-gap-y-1">
							<StatusTabs
								value={statusFilter}
								onChange={(key) => {
									setStatusFilter(key);
									setPage(1);
								}}
								tabs={[
									{ value: 'all', label: __('All', 'gem-multilingual') },
									{ value: 'untranslated', label: __('Untranslated', 'gem-multilingual') },
									{ value: 'translated', label: __('Translated', 'gem-multilingual') },
								]}
							/>
						</div>
	
						<div className="gemml-ml-auto gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-end gemml-gap-2">
							<Button variant="secondary" loading={scan.isPending} onClick={onRescan}>
								{__('Re-scan', 'gem-multilingual')}
							</Button>
							<SearchBox
								className="gemml-w-52"
								value={search}
								placeholder={__('Search…', 'gem-multilingual')}
								onSearch={(keyword) => {
									setPage(1);
									setSearch(keyword);
								}}
							/>
						</div>
					</div>
					<div className="gemml-mt-3 gemml-grid gemml-grid-cols-2 gemml-rounded gemml-bg-body gemml-px-3 gemml-py-3 gemml-text-sm gemml-font-semibold gemml-text-ink">
						<span>{__('Source', 'gem-multilingual')}</span>
						<span>{__('Translation', 'gem-multilingual')}</span>
					</div>
				</div>
			</div>

			<Card table className="gemml-rounded-t-none gemml-border-t-0 [&>div]:gemml-pt-0">
				{/* ---- Rows ---- */}
				{rows.length === 0 ? (
					<Table.Empty columns={[__('Source', 'gem-multilingual'), __('Translation', 'gem-multilingual')]}>
						{statusFilter === 'untranslated'
							? __('Nothing untranslated. Nice work.', 'gem-multilingual')
							: __('No strings match.', 'gem-multilingual')}
					</Table.Empty>
				) : (
					<Table.Root>
						<Table.Body>
							{rows.map((row) => (
								<StringRow
									key={row.string_id}
									row={row}
									draft={drafts[row.string_id]}
									wpOrgProjectUrl={wpOrgProjectUrl}
									onChange={onChange}
								/>
							))}
						</Table.Body>
					</Table.Root>
				)}

				{/* ---- Pagination ---- */}
				<Pagination
					total={total}
					shown={rows.length}
					page={page}
					perPage={perPage}
					onPage={setPage}
					onPerPage={(n) => {
						setPerPage(n);
						setPage(1);
					}}
				/>
			</Card>

			{dirtyCount > 0 && (
				<div className="gemml-sticky gemml-bottom-4 gemml-z-30 gemml-mt-4 gemml-flex gemml-items-center gemml-justify-between gemml-gap-3 gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-px-4 gemml-py-3 gemml-shadow-gemml">
					<span className="gemml-text-sm gemml-text-ink">
						{sprintf(
							/* translators: %d: number of unsaved translations. */
							_n('%d unsaved change', '%d unsaved changes', dirtyCount, 'gem-multilingual'),
							dirtyCount
						)}
					</span>
					<span className="gemml-flex gemml-items-center gemml-gap-2">
						<Button size="sm" variant="ghost" onClick={onDiscard}>
							{__('Discard', 'gem-multilingual')}
						</Button>
						<Button size="sm" loading={bulkSave.isPending} onClick={onSaveAll}>
							{__('Save all', 'gem-multilingual')}
						</Button>
					</span>
				</div>
			)}

			{aiOpen && (
				<AiTranslateModal
					pkg={pkg}
					lang={lang}
					langRow={langRow}
					sourceName={(languages.data || []).find((l) => l.is_default)?.name || __('English', 'gem-multilingual')}
					onClose={() => setAiOpen(false)}
					onNotify={setToast}
				/>
			)}

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

function StringRow({ row, draft, wpOrgProjectUrl, onChange }) {
	const value = draft?.value ?? row.translation ?? '';
	const dirty = draft?.dirty;
	const status = draft?.status || row.translation_status || '';
	const fromWpOrg = status === 'wp_org';
	const empty = value.trim() === '';

	return (
		<Table.Row className={`gemml-align-top ${dirty ? 'gemml-bg-warning-light' : ''}`}>
			<Table.Cell className="gemml-w-1/2 gemml-align-top">
				<div className="gemml-whitespace-pre-wrap gemml-break-words gemml-text-sm gemml-leading-relaxed gemml-text-ink">
					{row.source}
				</div>
				{(row.file_ref || row.context) && (
					<div className="gemml-mt-1.5 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-x-3 gemml-gap-y-1 gemml-text-xs gemml-text-muted">
						{row.file_ref && (
							<span title={row.file_ref} className="gemml-font-mono">
								{shortRef(row.file_ref)}
							</span>
						)}
						{row.context && (
							<span>
								{__('Context', 'gem-multilingual')}: <code>{row.context}</code>
							</span>
						)}
					</div>
				)}
			</Table.Cell>
			<Table.Cell className="gemml-align-top">
				<TextArea
					rows={Math.min(6, Math.max(1, Math.ceil((row.source?.length || 0) / 60)))}
					value={value}
					placeholder={empty ? __('Type the translation…', 'gem-multilingual') : ''}
					onChange={(e) => onChange(row.string_id, e.target.value)}
				/>
				<div className="gemml-mt-1 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2 gemml-text-xs">
					{empty && (
						<button
							type="button"
							onClick={() => onChange(row.string_id, row.source || '')}
							className="gemml-bare gemml-cursor-pointer gemml-border-0 gemml-bg-transparent gemml-p-0 gemml-text-xs gemml-text-primary hover:gemml-underline"
						>
							{__('Copy source', 'gem-multilingual')}
						</button>
					)}
					{fromWpOrg && (
						<span className="gemml-rounded gemml-bg-emerald-100 gemml-px-1.5 gemml-py-0.5 gemml-text-emerald-800">
							🌐 {__('From translate.wordpress.org', 'gem-multilingual')}
						</span>
					)}
					{status === 'translated' && !dirty && (
						<span className="gemml-rounded gemml-bg-blue-100 gemml-px-1.5 gemml-py-0.5 gemml-text-blue-800">
							{__('Translated', 'gem-multilingual')}
						</span>
					)}
					{status === 'draft' && (
						<span className="gemml-rounded gemml-bg-body gemml-px-1.5 gemml-py-0.5 gemml-text-label">
							{__('Draft', 'gem-multilingual')}
						</span>
					)}
					{dirty && (
						<span className="gemml-rounded gemml-bg-amber-100 gemml-px-1.5 gemml-py-0.5 gemml-text-amber-800">
							{__('Unsaved', 'gem-multilingual')}
						</span>
					)}
					{wpOrgProjectUrl && status === 'translated' && !dirty && (
						<a
							href={`${wpOrgProjectUrl}?filters[term]=${encodeURIComponent(row.source)}`}
							target="_blank"
							rel="noopener noreferrer"
							className="gemml-text-xs gemml-text-muted gemml-no-underline hover:gemml-text-primary"
						>
							{__('Suggest on WP.org →', 'gem-multilingual')}
						</a>
					)}
				</div>
			</Table.Cell>
		</Table.Row>
	);
}

function ExportMenu({ onExport, loading, pkg, lang, wpOrgProjectUrl }) {
	const [open, setOpen] = useState(false);
	const close = () => setOpen(false);

	return (
		<div className="gemml-relative">
			<Button variant="secondary" loading={loading} onClick={() => setOpen((o) => !o)}>
				{__('Export ▾', 'gem-multilingual')}
			</Button>
			{open && (
				<div
					className="gemml-absolute gemml-right-0 gemml-z-10 gemml-mt-1 gemml-w-72 gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-shadow-card"
					onMouseLeave={close}
				>
					<button
						type="button"
						onClick={() => { close(); onExport({ exclude_status: '' }); }}
						className="gemml-bare gemml-block gemml-w-full gemml-px-3 gemml-py-2 gemml-text-left gemml-text-sm hover:gemml-bg-body"
					>
						<div className="gemml-font-medium">{__('Download PO/MO', 'gem-multilingual')}</div>
						<div className="gemml-text-xs gemml-text-muted">
							{sprintf(
								/* translators: %s: text domain. */
								__('Downloads %s-{locale}.po and .mo to your computer.', 'gem-multilingual'),
								pkg.text_domain
							)}
						</div>
					</button>
					{pkg.wp_org_hosted && (
						<>
							<button
								type="button"
								onClick={() => { close(); onExport({ exclude_status: 'wp_org' }); }}
								className="gemml-bare gemml-block gemml-w-full gemml-border-t gemml-border-line gemml-px-3 gemml-py-2 gemml-text-left gemml-text-sm hover:gemml-bg-body"
							>
								<div className="gemml-font-medium">{__('Export PO for WordPress.org', 'gem-multilingual')}</div>
								<div className="gemml-text-xs gemml-text-muted">
									{__('PO file with only your edits (skips community translations). Upload to translate.wordpress.org.', 'gem-multilingual')}
								</div>
							</button>
							{wpOrgProjectUrl && (
								<a
									href={wpOrgProjectUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="gemml-block gemml-border-t gemml-border-line gemml-px-3 gemml-py-2 gemml-text-sm gemml-no-underline hover:gemml-bg-body"
								>
									<div className="gemml-font-medium gemml-text-primary">
										{__('Contribute on translate.wordpress.org →', 'gem-multilingual')}
									</div>
									<div className="gemml-text-xs gemml-text-muted">
										{__('Opens the GlotPress project page in a new tab.', 'gem-multilingual')}
									</div>
								</a>
							)}
						</>
					)}
				</div>
			)}
		</div>
	);
}
