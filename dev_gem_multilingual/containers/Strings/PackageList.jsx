import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import { Table } from '../../components/ui/Table';
import Button from '../../components/Button';
import Pagination from '../../components/Pagination';
import SearchBox from '../../components/SearchBox';
import StatusTabs from '../../components/StatusTabs';
import Toast from '../../components/Toast';
import { TextInput } from '../../components/Input';
import { PageSkeleton } from '../../components/Skeleton';
import { usePackages, useScanPackage, useAuditPackage } from '../../hooks/usePackages';
import AuditModal, { auditIssueCount } from './AuditModal';
import { setPage, setPerPage, setSearch, setType } from '../../lib/store';
import { useLanguages } from '../../hooks/useLanguages';
import { formatErrorMessage } from '../../lib/format';

/**
 * Loco-style landing page. One row per installed plugin/theme with a
 * translation-progress strip per active language. Click a row to drill into
 * its dedicated editor.
 */
export default function PackageList() {
	const navigate = useNavigate();
	const dispatch = useDispatch();
	const { page, perPage, search: filter, type: typeFilter } = useSelector((state) => state.packagesList);
	const packages = usePackages({ page, per_page: perPage, search: filter, type: typeFilter });
	const languages = useLanguages();
	const scan = useScanPackage();
	const [toast, setToast] = useState(null);
	const [scanningSlug, setScanningSlug] = useState('');
	const audit = useAuditPackage();
	const [auditingSlug, setAuditingSlug] = useState('');
	const [auditProgress, setAuditProgress] = useState(null);
	const [auditView, setAuditView] = useState(null); // package whose findings are open

	if (packages.isLoading) return <PageSkeleton />;
	if (packages.error) return <p className="gemml-text-red-600">{formatErrorMessage(packages.error)}</p>;

	const langCodes = packages.data?.meta?.languages || [];
	const langByCode = Object.fromEntries((languages.data || []).map((l) => [l.code, l]));
	const defaultLang = (languages.data || []).find((l) => l.is_default);
	const firstTargetLang = langCodes[0];

	const rows = packages.data?.rows || [];
	const meta = packages.data?.meta || {};
	const counts = meta.counts || {};
	const total = meta.total || 0;
	const currentPage = meta.page || page;

	const onScan = async (row) => {
		setScanningSlug(row.slug);
		try {
			const result = await scan.mutateAsync({ slug: row.slug });
			const wpOrg = result?.wporg?.imported || 0;
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: 1: plugin name, 2: string count, 3: WP.org imported count. */
					__('Scanned %1$s — found %2$d strings, imported %3$d community translations.', 'gem-multilingual'),
					row.name,
					result?.string_count ?? 0,
					wpOrg
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		} finally {
			setScanningSlug('');
		}
	};

	const onAudit = async (row, { openAfter = true } = {}) => {
		setAuditingSlug(row.slug);
		setAuditProgress(null);
		try {
			const result = await audit.mutateAsync({
				slug: row.slug,
				onProgress: (done, total) => setAuditProgress({ done, total }),
			});
			if (openAfter) setAuditView(row);
			const issues = auditIssueCount(result?.counts);
			setToast({
				tone: issues ? 'info' : 'success',
				message: issues
					? sprintf(
							/* translators: 1: plugin name, 2: issue count. */
							__('Audited %1$s — %2$d translation issues found.', 'gem-multilingual'),
							row.name,
							issues
						)
					: sprintf(
							/* translators: %s: plugin name. */
							__('Audited %s — no translation issues found.', 'gem-multilingual'),
							row.name
						),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		} finally {
			setAuditingSlug('');
			setAuditProgress(null);
		}
	};

	if (langCodes.length === 0) {
		return (
			<>
				<PageHeader
					title={__('Strings', 'gem-multilingual')}
					description={__('Translate strings from installed plugins and themes.', 'gem-multilingual')}
				/>
				<Card>
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
						{__('Add at least one non-default language to start translating plugins.', 'gem-multilingual')}
					</p>
				</Card>
			</>
		);
	}

	return (
		<>
			<PageHeader
				title={__('Strings', 'gem-multilingual')}
				description={__('Pick a plugin or theme to translate. Each one is scanned on demand and tracks its own progress.', 'gem-multilingual')}
				actions={
					<Link
						to="/strings/legacy"
						className="gemml-text-xs gemml-text-muted gemml-no-underline hover:gemml-text-label"
					>
						{__('Advanced (flat view) →', 'gem-multilingual')}
					</Link>
				}
			/>

			<Card table>
				<Table.Toolbar variant="tabs">
					<StatusTabs
						value={typeFilter}
						onChange={(key) => dispatch(setType(key))}
						tabs={[
							{ value: 'all', label: __('All', 'gem-multilingual'), count: counts.all || 0 },
							{ value: 'plugin', label: __('Plugins', 'gem-multilingual'), count: counts.plugin || 0 },
							{ value: 'theme', label: __('Themes', 'gem-multilingual'), count: counts.theme || 0 },
						]}
					/>
					<SearchBox
						value={filter}
						placeholder={__('Search plugins & themes…', 'gem-multilingual')}
						onSearch={(keyword) => dispatch(setSearch(keyword))}
					/>
				</Table.Toolbar>

				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.ColumnHeader>{__('Plugin / Theme', 'gem-multilingual')}</Table.ColumnHeader>
							<Table.ColumnHeader className="gemml-w-32">{__('Text domain', 'gem-multilingual')}</Table.ColumnHeader>
							<Table.ColumnHeader className="gemml-w-24">{__('Strings', 'gem-multilingual')}</Table.ColumnHeader>
							<Table.ColumnHeader>{__('Translation progress', 'gem-multilingual')}</Table.ColumnHeader>
							<Table.ColumnHeader className="gemml-w-56" />
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{rows.map((row) => (
							<PackageRow
								key={`${row.type}-${row.slug}`}
								row={row}
								langCodes={langCodes}
								langByCode={langByCode}
								firstTargetLang={firstTargetLang}
								onScan={onScan}
								scanning={scanningSlug === row.slug}
								defaultLang={defaultLang}
								onAudit={onAudit}
								onViewAudit={setAuditView}
								auditing={auditingSlug === row.slug}
								auditProgress={auditingSlug === row.slug ? auditProgress : null}
							/>
						))}
						{rows.length === 0 && (
							<Table.Row>
								<Table.Cell colSpan={5}>
									<Table.Empty>{__('No matches.', 'gem-multilingual')}</Table.Empty>
								</Table.Cell>
							</Table.Row>
						)}
					</Table.Body>
				</Table.Root>

				<Pagination
					total={total}
					shown={rows.length}
					page={currentPage}
					perPage={perPage}
					onPage={(p) => dispatch(setPage(p))}
					onPerPage={(n) => dispatch(setPerPage(n))}
				/>
			</Card>

			{auditView && (
				<AuditModal
					pkg={auditView}
					onClose={() => setAuditView(null)}
					onStart={
						firstTargetLang
							? () => {
									const slug = auditView.slug;
									setAuditView(null);
									navigate(`/strings/${slug}/${firstTargetLang}`);
							  }
							: undefined
					}
					onRerun={() => onAudit(auditView, { openAfter: false })}
					running={auditingSlug === auditView.slug}
					progress={auditingSlug === auditView.slug ? auditProgress : null}
				/>
			)}

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}

/**
 * Per-row audit control: "Audit" until it has been run once, then a badge with
 * the issue count that opens the findings.
 */
function AuditButton({ row, onAudit, onViewAudit, auditing, progress }) {
	const issues = auditIssueCount(row.audit);

	if (auditing) {
		return (
			<Button size="sm" variant="secondary" loading disabled>
				{progress ? `${progress.done}/${progress.total}` : __('Audit', 'gem-multilingual')}
			</Button>
		);
	}
	if (!row.audit) {
		return (
			<Button
				size="sm"
				variant="secondary"
				onClick={() => onAudit(row)}
				title={__('Check for missing text domains and hardcoded text', 'gem-multilingual')}
			>
				{__('Audit', 'gem-multilingual')}
			</Button>
		);
	}
	return (
		<button
			type="button"
			onClick={() => onViewAudit(row)}
			title={__('View translation-readiness findings', 'gem-multilingual')}
			className={`gemml-bare gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-solid gemml-px-2.5 gemml-py-1.5 gemml-text-xs gemml-font-medium ${
				issues
					? 'gemml-border-amber-300 gemml-bg-amber-50 gemml-text-amber-800'
					: 'gemml-border-emerald-300 gemml-bg-emerald-50 gemml-text-emerald-800'
			}`}
		>
			{issues
				? sprintf(
						/* translators: %d: number of translation issues. */
						_n('%d issue', '%d issues', issues, 'gem-multilingual'),
						issues
					)
				: __('✓ Clean', 'gem-multilingual')}
		</button>
	);
}

function PackageRow({
	row,
	langCodes,
	langByCode,
	firstTargetLang,
	onScan,
	scanning,
	defaultLang,
	onAudit,
	onViewAudit,
	auditing,
	auditProgress,
}) {
	const hasStrings = row.string_count > 0;
	return (
		<Table.Row className="gemml-align-top">
			<Table.Cell>
				<div className="gemml-flex gemml-items-center gemml-gap-2">
					<span
						className={`gemml-rounded gemml-px-1.5 gemml-py-0.5 gemml-text-[10px] gemml-font-semibold gemml-uppercase ${
							row.type === 'theme'
								? 'gemml-bg-purple-100 gemml-text-purple-800'
								: 'gemml-bg-indigo-100 gemml-text-indigo-800'
						}`}
					>
						{row.type === 'theme' ? __('theme', 'gem-multilingual') : __('plugin', 'gem-multilingual')}
					</span>
					<span className="gemml-font-medium gemml-text-ink">{row.name}</span>
					{row.wp_org_hosted && (
						<span
							title={__('Hosted on wordpress.org/plugins/', 'gem-multilingual')}
							className="gemml-text-[10px] gemml-text-emerald-700"
						>
							🌐 WP.org
						</span>
					)}
				</div>
				<div className="gemml-mt-0.5 gemml-text-xs gemml-text-muted">
					v{row.version}
				</div>
			</Table.Cell>
			<Table.Cell className="gemml-text-xs gemml-text-muted">
				<code>{row.text_domain}</code>
			</Table.Cell>
			<Table.Cell className="gemml-text-xs">
				{hasStrings ? (
					<span>{row.string_count}</span>
				) : (
					<span className="gemml-text-muted">{__('Not scanned', 'gem-multilingual')}</span>
				)}
			</Table.Cell>
			<Table.Cell>
				{hasStrings ? (
					<div className="gemml-flex gemml-flex-wrap gemml-gap-2">
						{langCodes.map((code) => {
							const stats = row.per_lang?.[code] || { total: 0, translated: 0, wp_org: 0, draft: 0, missing: 0 };
							const done = stats.translated + stats.wp_org + stats.draft;
							const total = stats.total || row.string_count;
							const pct = total > 0 ? Math.round((done / total) * 100) : 0;
							return (
								<Link
									key={code}
									to={`/strings/${row.slug}/${code}`}
									className="gemml-inline-flex gemml-items-center gemml-gap-1.5 gemml-rounded-full gemml-border gemml-border-line gemml-bg-surface gemml-px-2.5 gemml-py-1 gemml-text-xs gemml-text-label gemml-no-underline hover:gemml-bg-body"
									title={sprintf(
										/* translators: 1: language name, 2: translated, 3: wp_org, 4: total. */
										__('%1$s — %2$d translated, %3$d from WP.org, %4$d total', 'gem-multilingual'),
										langByCode[code]?.name || code,
										stats.translated,
										stats.wp_org,
										total
									)}
								>
									<span className="gemml-font-medium">{code}</span>
									<span className="gemml-text-[10px] gemml-text-muted">{pct}%</span>
									<span
										className="gemml-h-1.5 gemml-w-12 gemml-overflow-hidden gemml-rounded-full gemml-bg-line"
										aria-hidden="true"
									>
										<span
											className="gemml-block gemml-h-full gemml-bg-emerald-500"
											style={{ width: `${pct}%` }}
										/>
									</span>
								</Link>
							);
						})}
					</div>
				) : (
					<span className="gemml-text-xs gemml-text-muted">
						{__('Click Scan to discover strings.', 'gem-multilingual')}
					</span>
				)}
			</Table.Cell>
			<Table.Cell className="gemml-text-right">
				<div className="gemml-flex gemml-items-center gemml-justify-end gemml-gap-2">
					<AuditButton
						row={row}
						onAudit={onAudit}
						onViewAudit={onViewAudit}
						auditing={auditing}
						progress={auditProgress}
					/>
					{hasStrings ? (
						<Link
							to={`/strings/${row.slug}/${firstTargetLang}`}
							className="gemml-inline-flex gemml-items-center gemml-rounded-md gemml-bg-primary gemml-px-3 gemml-py-1.5 gemml-text-xs gemml-font-medium gemml-text-white gemml-no-underline hover:gemml-bg-primary-hover"
						>
							{__('Open', 'gem-multilingual')}
						</Link>
					) : (
						<Button size="sm" variant="secondary" loading={scanning} onClick={() => onScan(row)}>
							{__('Scan', 'gem-multilingual')}
						</Button>
					)}
				</div>
			</Table.Cell>
		</Table.Row>
	);
}
