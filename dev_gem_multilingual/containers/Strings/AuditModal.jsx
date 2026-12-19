import { useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';

import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { usePackageAudit } from '../../hooks/usePackages';
import { formatErrorMessage } from '../../lib/format';

const TYPES = [
	{
		key: 'missing_domain',
		label: () => __('Missing domain', 'gem-multilingual'),
		hint: () =>
			__('A translation call with no text domain, or a variable instead of a literal. WordPress cannot load translations for it.', 'gem-multilingual'),
	},
	{
		key: 'wrong_domain',
		label: () => __('Wrong domain', 'gem-multilingual'),
		hint: () =>
			__('The call uses a different text domain than this plugin declares, so its translations will not be found.', 'gem-multilingual'),
	},
	{
		key: 'hardcoded',
		label: () => __('Likely hardcoded', 'gem-multilingual'),
		hint: () =>
			__('Visible text that is not wrapped in __() or _e(). This is a best-effort guess — review each one.', 'gem-multilingual'),
	},
];

const VISIBLE_ROWS = 300;

/** Save the full stored report as a .json file, entirely in the browser. */
function downloadReport(pkg, audit) {
	const report = {
		package: pkg.name,
		slug: pkg.slug,
		text_domain: audit.text_domain || pkg.text_domain,
		generated_at: new Date((audit.updated_at || Date.now() / 1000) * 1000).toISOString(),
		counts: audit.counts,
		truncated: !!audit.truncated,
		findings: audit.findings || [],
	};
	const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `${pkg.slug}-translation-audit.json`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

/** Total issues across the three finding types. */
export function auditIssueCount(audit) {
	if (!audit) return 0;
	return (audit.missing_domain || 0) + (audit.wrong_domain || 0) + (audit.hardcoded || 0);
}

export default function AuditModal({ pkg, onClose, onStart, onRerun, running, progress }) {
	const detail = usePackageAudit(pkg.slug);
	const [type, setType] = useState('');

	const audit = detail.data;
	const counts = audit?.counts || {};
	const active = type || TYPES.find((t) => (counts[t.key] || 0) > 0)?.key || TYPES[0].key;
	const allOfType = (audit?.findings || []).filter((f) => f.type === active);
	const findings = allOfType.slice(0, VISIBLE_ROWS);
	const activeMeta = TYPES.find((t) => t.key === active);

	return (
		<Modal
			open
			onClose={onClose}
			size="lg"
			title={sprintf(
				/* translators: %s: plugin or theme name. */
				__('Translation readiness — %s', 'gem-multilingual'),
				pkg.name
			)}
			subtitle={sprintf(
				/* translators: %s: text domain. */
				__('Expected text domain: %s', 'gem-multilingual'),
				pkg.text_domain
			)}
			footer={
				<>
					<Button variant="secondary" disabled={!audit} onClick={() => downloadReport(pkg, audit)}>
						{__('Download JSON', 'gem-multilingual')}
					</Button>
					<Button variant="secondary" loading={running} onClick={onRerun}>
						{running && progress
							? sprintf(
									/* translators: 1: files done, 2: total files. */
									__('Auditing %1$d / %2$d files…', 'gem-multilingual'),
									progress.done,
									progress.total
								)
							: __('Re-run audit', 'gem-multilingual')}
					</Button>
					<Button
						disabled={!onStart || !(pkg.string_count > 0)}
						title={
							pkg.string_count > 0
								? undefined
								: __('Scan this plugin first to find its strings.', 'gem-multilingual')
						}
						onClick={onStart}
					>
						{__('Start translating →', 'gem-multilingual')}
					</Button>
				</>
			}
		>
			{detail.isLoading && <p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('Loading…', 'gem-multilingual')}</p>}
			{detail.error && <p className="gemml-m-0 gemml-text-sm gemml-text-red-600">{formatErrorMessage(detail.error)}</p>}

			{audit && (
				<>
					<div className="gemml-mb-4 gemml-grid gemml-grid-cols-3 gemml-gap-3">
						{TYPES.map((t) => (
							<button
								key={t.key}
								type="button"
								onClick={() => setType(t.key)}
								className={clsx(
									'gemml-bare gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-solid gemml-bg-surface gemml-p-3 gemml-text-left',
									active === t.key ? 'gemml-border-primary' : 'gemml-border-line'
								)}
							>
								<div className="gemml-text-2xl gemml-font-semibold gemml-text-ink">{counts[t.key] || 0}</div>
								<div className="gemml-text-xs gemml-text-muted">{t.label()}</div>
							</button>
						))}
					</div>

					<p className="gemml-mb-3 gemml-mt-0 gemml-text-xs gemml-text-muted">
						{activeMeta.hint()}{' '}
						{sprintf(
							/* translators: 1: translation calls found, 2: files scanned. */
							__('%1$d translation calls checked across %2$d files.', 'gem-multilingual'),
							counts.calls || 0,
							audit.scanned_files || 0
						)}
					</p>

					{findings.length === 0 ? (
						<p className="gemml-m-0 gemml-py-6 gemml-text-center gemml-text-sm gemml-text-muted">
							{__('Nothing found here.', 'gem-multilingual')}
						</p>
					) : (
						<div className="gemml-overflow-x-auto">
							<table className="gemml-w-full gemml-border-collapse gemml-text-xs">
								<thead>
									<tr className="gemml-text-left gemml-text-muted">
										<th className="gemml-py-2 gemml-pr-3 gemml-font-medium">{__('Location', 'gem-multilingual')}</th>
										<th className="gemml-py-2 gemml-pr-3 gemml-font-medium">{__('Text', 'gem-multilingual')}</th>
										{active === 'wrong_domain' && (
											<th className="gemml-py-2 gemml-font-medium">{__('Domain used', 'gem-multilingual')}</th>
										)}
									</tr>
								</thead>
								<tbody>
									{findings.map((f, i) => (
										<tr key={`${f.file}:${f.line}:${i}`} className="gemml-border-t gemml-border-line gemml-align-top">
											<td className="gemml-py-2 gemml-pr-3 gemml-font-mono gemml-text-muted">
												{f.file}:{f.line}
											</td>
											<td className="gemml-py-2 gemml-pr-3 gemml-text-ink">{f.text}</td>
											{active === 'wrong_domain' && (
												<td className="gemml-py-2 gemml-font-mono">{f.found}</td>
											)}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}

					{allOfType.length > VISIBLE_ROWS && (
						<p className="gemml-mb-0 gemml-mt-3 gemml-text-xs gemml-text-muted">
							{sprintf(
								/* translators: 1: rows shown, 2: total rows. */
								__('Showing the first %1$d of %2$d. Download the JSON for the full list.', 'gem-multilingual'),
								VISIBLE_ROWS,
								allOfType.length
							)}
						</p>
					)}

					{audit.truncated && (
						<p className="gemml-mb-0 gemml-mt-3 gemml-text-xs gemml-text-muted">
							{__('The stored list is capped at 3,000 findings; the counts above are complete.', 'gem-multilingual')}
						</p>
					)}
				</>
			)}
		</Modal>
	);
}
