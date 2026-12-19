import { useCallback, useEffect, useState } from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';

import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { Select } from '../../components/ui/Select';
import { TextArea } from '../../components/Input';
import { fetchUntranslated, useCsvImport } from '../../hooks/usePackages';
import { buildCsv, buildPrompt, copyText, downloadText } from '../../lib/aiTranslate';
import { formatErrorMessage } from '../../lib/format';

const BATCH_SIZES = [100, 200, 300, 500];

// The select menu is portalled to <body>; lift it above the modal overlay.
const modalSelectStyles = {
	menuPortal: (base) => ({ ...base, zIndex: 100001 }),
};

const ISSUE_LABELS = {
	placeholder_mismatch: () => __('Rejected — placeholder or HTML tag was lost', 'gem-multilingual'),
	unknown_id: () => __('Skipped — id does not belong to this plugin', 'gem-multilingual'),
	empty: () => __('Skipped — no translation given', 'gem-multilingual'),
	already_translated: () => __('Skipped — already translated (tick "overwrite" to replace)', 'gem-multilingual'),
	unchanged: () => __('Imported, but identical to the source — check these', 'gem-multilingual'),
};

const STEPS = [
	{ n: 1, label: () => __('Copy', 'gem-multilingual'), hint: () => __('Prompt + strings', 'gem-multilingual') },
	{ n: 2, label: () => __('Paste', 'gem-multilingual'), hint: () => __("AI's answer", 'gem-multilingual') },
	{ n: 3, label: () => __('Import', 'gem-multilingual'), hint: () => __('Review & save', 'gem-multilingual') },
];

function Check() {
	return (
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<polyline points="20 6 9 17 4 12" />
		</svg>
	);
}

/** Numbered progress bar. Finished steps can be clicked to go back. */
function Stepper({ step, reached, onGo }) {
	return (
		<ol className="gemml-m-0 gemml-mb-6 gemml-flex gemml-list-none gemml-items-start gemml-p-0">
			{STEPS.map((s, i) => {
				const done = s.n < step;
				const current = s.n === step;
				const clickable = s.n <= reached && !current;
				return (
					<li key={s.n} className={clsx('gemml-flex gemml-items-start', i < STEPS.length - 1 && 'gemml-flex-1')}>
						<button
							type="button"
							disabled={!clickable}
							onClick={() => onGo(s.n)}
							aria-current={current ? 'step' : undefined}
							className={clsx(
								'gemml-bare gemml-flex gemml-flex-col gemml-items-center gemml-gap-1 gemml-border-0 gemml-bg-transparent gemml-p-0',
								clickable ? 'gemml-cursor-pointer' : 'gemml-cursor-default'
							)}
						>
							<span
								className={clsx(
									'gemml-flex gemml-h-8 gemml-w-8 gemml-items-center gemml-justify-center gemml-rounded-full gemml-border-2 gemml-border-solid gemml-text-sm gemml-font-semibold gemml-transition-colors',
									done && 'gemml-border-primary gemml-bg-primary gemml-text-white',
									current && 'gemml-border-primary gemml-bg-surface gemml-text-primary',
									!done && !current && 'gemml-border-line gemml-bg-surface gemml-text-muted'
								)}
							>
								{done ? <Check /> : s.n}
							</span>
							<span className={clsx('gemml-text-sm gemml-font-medium', current ? 'gemml-text-ink' : 'gemml-text-label')}>
								{s.label()}
							</span>
							<span className="gemml-text-11 gemml-text-muted">{s.hint()}</span>
						</button>
						{i < STEPS.length - 1 && (
							<span
								className={clsx(
									'gemml-mx-3 gemml-mt-4 gemml-h-0.5 gemml-flex-1 gemml-rounded',
									done ? 'gemml-bg-primary' : 'gemml-bg-line'
								)}
								aria-hidden="true"
							/>
						)}
					</li>
				);
			})}
		</ol>
	);
}

/**
 * Translate one plugin/theme with an external AI model, as a three-step wizard:
 * copy a prompt + CSV of its untranslated strings, paste the model's CSV back,
 * review the check and import. Works in batches so each chat stays within the
 * model's limits.
 */
export default function AiTranslateModal({ pkg, lang, langRow, sourceName, onClose, onNotify }) {
	const [step, setStep] = useState(1);
	const [reached, setReached] = useState(1);
	const [batch, setBatch] = useState(200);
	// How many untranslated strings have already been handed out (copied or
	// downloaded) and are waiting for the AI's answer. The next batch starts here.
	const [offset, setOffset] = useState(0);
	const [remaining, setRemaining] = useState(null);
	const [handedOut, setHandedOut] = useState(null); // { from, to } of the last copy
	const [busy, setBusy] = useState('');
	const [csv, setCsv] = useState('');
	const [overwrite, setOverwrite] = useState(false);
	const [report, setReport] = useState(null);
	const [imported, setImported] = useState(null); // saved count after a successful import
	const importer = useCsvImport();

	const targetName = langRow?.name || lang;
	const prompt = buildPrompt({
		sourceName,
		targetName,
		targetCode: lang,
		pluginName: pkg.name,
	});

	const goTo = (n) => {
		setStep(n);
		setReached((r) => Math.max(r, n));
	};

	const refresh = useCallback(async () => {
		try {
			const { total } = await fetchUntranslated({ domain: pkg.text_domain, lang, limit: 1 });
			setRemaining(total);
		} catch (err) {
			setRemaining(null);
		}
	}, [pkg.text_domain, lang]);

	useEffect(() => {
		refresh();
	}, [refresh]);

	const nextBatch = async () => {
		const { rows, total } = await fetchUntranslated({ domain: pkg.text_domain, lang, limit: offset + batch });
		setRemaining(total);
		return rows.slice(offset);
	};

	const run = async (key, fn) => {
		setBusy(key);
		try {
			await fn();
		} catch (err) {
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		} finally {
			setBusy('');
		}
	};

	const handOut = (rows) => {
		setHandedOut({ from: offset + 1, to: offset + rows.length });
		setOffset((o) => o + rows.length);
	};

	const onCopyAll = () =>
		run('copy', async () => {
			const rows = await nextBatch();
			if (!rows.length) {
				onNotify({ tone: 'success', message: __('Nothing left to translate.', 'gem-multilingual') });
				return;
			}
			await copyText(`${prompt}\n${buildCsv(rows)}`);
			handOut(rows);
		});

	const onCopyPrompt = () =>
		run('prompt', async () => {
			await copyText(prompt);
			onNotify({ tone: 'success', message: __('Prompt copied.', 'gem-multilingual') });
		});

	const onDownload = () =>
		run('download', async () => {
			const rows = await nextBatch();
			if (!rows.length) {
				onNotify({ tone: 'success', message: __('Nothing left to translate.', 'gem-multilingual') });
				return;
			}
			downloadText(buildCsv(rows), `${pkg.slug}-${lang}-to-translate-${offset + 1}-${offset + rows.length}.csv`);
			handOut(rows);
		});

	const onFile = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			setCsv(String(reader.result || ''));
			setReport(null);
		};
		reader.readAsText(file);
		e.target.value = '';
	};

	const onCheck = async () => {
		try {
			setReport(await importer.mutateAsync({ slug: pkg.slug, lang, csv, overwrite, commit: false }));
			goTo(3);
		} catch (err) {
			setReport(null);
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const onImport = async () => {
		try {
			const result = await importer.mutateAsync({ slug: pkg.slug, lang, csv, overwrite, commit: true });
			setImported(result.saved);
			setCsv('');
			setReport(null);
			// Imported strings leave the untranslated list, so the next batch
			// moves up by the same amount.
			setOffset((o) => Math.max(0, o - result.saved));
			refresh();
		} catch (err) {
			onNotify({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	const onAnotherBatch = () => {
		setImported(null);
		setReached(1);
		setStep(1);
	};

	const ready = report?.counts?.ready || 0;
	const allHandedOut = remaining !== null && offset >= remaining;
	const finished = imported !== null;

	// ---- Footer: Back on the left, the step's main action on the right. ----
	let footer;
	if (finished) {
		footer = (
			<div className="gemml-flex gemml-w-full gemml-items-center gemml-justify-between gemml-gap-3">
				<Button variant="secondary" onClick={onClose}>
					{__('Close', 'gem-multilingual')}
				</Button>
				{remaining > 0 && (
					<Button onClick={onAnotherBatch}>{__('Translate the next batch', 'gem-multilingual')}</Button>
				)}
			</div>
		);
	} else if (step === 1) {
		footer = (
			<div className="gemml-flex gemml-w-full gemml-items-center gemml-justify-between gemml-gap-3">
				<Button variant="secondary" onClick={onClose}>
					{__('Close', 'gem-multilingual')}
				</Button>
				<Button onClick={() => goTo(2)}>{__('Next: paste the answer →', 'gem-multilingual')}</Button>
			</div>
		);
	} else if (step === 2) {
		footer = (
			<div className="gemml-flex gemml-w-full gemml-items-center gemml-justify-between gemml-gap-3">
				<Button variant="secondary" onClick={() => setStep(1)}>
					{__('← Back', 'gem-multilingual')}
				</Button>
				<Button loading={importer.isPending} disabled={!csv.trim()} onClick={onCheck}>
					{__('Check →', 'gem-multilingual')}
				</Button>
			</div>
		);
	} else {
		footer = (
			<div className="gemml-flex gemml-w-full gemml-items-center gemml-justify-between gemml-gap-3">
				<Button variant="secondary" onClick={() => setStep(2)}>
					{__('← Back', 'gem-multilingual')}
				</Button>
				<Button loading={importer.isPending} disabled={ready === 0} onClick={onImport}>
					{sprintf(
						/* translators: %d: number of translations to import. */
						_n('Import %d translation', 'Import %d translations', ready, 'gem-multilingual'),
						ready
					)}
				</Button>
			</div>
		);
	}

	return (
		<Modal
			open
			onClose={onClose}
			size="lg"
			title={sprintf(
				/* translators: 1: plugin name, 2: language name. */
				__('Translate %1$s into %2$s with AI', 'gem-multilingual'),
				pkg.name,
				targetName
			)}
			subtitle={
				remaining === null
					? undefined
					: sprintf(
							/* translators: %d: untranslated string count. */
							_n('%d string still untranslated', '%d strings still untranslated', remaining, 'gem-multilingual'),
							remaining
						)
			}
			footer={footer}
		>
			<Stepper step={finished ? 4 : step} reached={finished ? 3 : reached} onGo={goTo} />

			{finished && (
				<div className="gemml-py-6 gemml-text-center">
					<span className="gemml-mx-auto gemml-mb-3 gemml-flex gemml-h-12 gemml-w-12 gemml-items-center gemml-justify-center gemml-rounded-full gemml-bg-emerald-100 gemml-text-emerald-700">
						<Check />
					</span>
					<h4 className="gemml-m-0 gemml-text-base gemml-font-semibold gemml-text-ink">
						{sprintf(
							/* translators: %d: number of translations saved. */
							_n('Imported %d translation', 'Imported %d translations', imported, 'gem-multilingual'),
							imported
						)}
					</h4>
					<p className="gemml-mb-0 gemml-mt-1 gemml-text-sm gemml-text-muted">
						{remaining > 0
							? sprintf(
									/* translators: %d: untranslated string count. */
									_n('%d string is still untranslated.', '%d strings are still untranslated.', remaining, 'gem-multilingual'),
									remaining
								)
							: __('Every string is translated.', 'gem-multilingual')}
					</p>
				</div>
			)}

			{/* ---- Step 1: copy ---- */}
			{!finished && step === 1 && (
				<div>
					<p className="gemml-m-0 gemml-mb-4 gemml-text-sm gemml-text-label">
						{__('Copy the prompt together with a batch of strings, then paste it into ChatGPT, Claude or Gemini.', 'gem-multilingual')}
					</p>

					<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
						<label className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-sm gemml-text-label">
							{__('Strings per batch', 'gem-multilingual')}
							<Select styles={modalSelectStyles} value={batch} onChange={(e) => setBatch(Number(e.target.value))}>
								{BATCH_SIZES.map((n) => (
									<option key={n} value={n}>{n}</option>
								))}
							</Select>
						</label>
						<Button loading={busy === 'copy'} onClick={onCopyAll} disabled={allHandedOut}>
							{__('Copy prompt + CSV', 'gem-multilingual')}
						</Button>
						<Button variant="secondary" loading={busy === 'download'} onClick={onDownload} disabled={allHandedOut}>
							{__('Download CSV', 'gem-multilingual')}
						</Button>
						<Button variant="ghost" loading={busy === 'prompt'} onClick={onCopyPrompt}>
							{__('Copy prompt only', 'gem-multilingual')}
						</Button>
					</div>

					{handedOut && (
						<p className="gemml-mb-0 gemml-mt-4 gemml-flex gemml-items-center gemml-gap-2 gemml-rounded gemml-bg-emerald-50 gemml-px-3 gemml-py-2 gemml-text-sm gemml-text-emerald-800">
							<Check />
							{sprintf(
								/* translators: 1: first string number, 2: last string number. */
								__('Strings %1$d–%2$d are ready to paste into your AI model.', 'gem-multilingual'),
								handedOut.from,
								handedOut.to
							)}
						</p>
					)}

					{remaining !== null && remaining > 0 && (
						<p className="gemml-mb-0 gemml-mt-3 gemml-text-sm gemml-text-ink">
							{allHandedOut
								? __('All strings have been copied. Continue to paste the AI answers.', 'gem-multilingual')
								: Math.min(offset + batch, remaining) === offset + 1
									? sprintf(
											/* translators: 1: string number, 2: total untranslated. */
											__('Next batch: string %1$d of %2$d.', 'gem-multilingual'),
											offset + 1,
											remaining
										)
									: sprintf(
											/* translators: 1: first string number, 2: last string number, 3: total untranslated. */
											__('Next batch: strings %1$d–%2$d of %3$d.', 'gem-multilingual'),
											offset + 1,
											Math.min(offset + batch, remaining),
											remaining
										)}
							{offset > 0 && (
								<>
									{' '}
									<button
										type="button"
										onClick={() => {
											setOffset(0);
											setHandedOut(null);
										}}
										className="gemml-bare gemml-cursor-pointer gemml-border-0 gemml-bg-transparent gemml-p-0 gemml-text-primary hover:gemml-underline"
									>
										{__('Start from the first string', 'gem-multilingual')}
									</button>
								</>
							)}
						</p>
					)}

					<p className="gemml-mb-0 gemml-mt-3 gemml-text-xs gemml-text-muted">
						{__('Each copy moves on to the next batch automatically, so you can copy several batches before importing. Your strings are sent to whichever AI service you choose.', 'gem-multilingual')}
					</p>
				</div>
			)}

			{/* ---- Step 2: paste ---- */}
			{!finished && step === 2 && (
				<div>
					<p className="gemml-m-0 gemml-mb-3 gemml-text-sm gemml-text-label">
						{__('Paste the CSV the AI returned, or upload it as a file. Extra text around the CSV is ignored.', 'gem-multilingual')}
					</p>
					<TextArea
						rows={9}
						value={csv}
						placeholder={'id,source,context,target\n12,"Save changes",,"…"'}
						onChange={(e) => {
							setCsv(e.target.value);
							setReport(null);
						}}
					/>
					<div className="gemml-mt-3 gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-3 gemml-text-sm">
						<label className="gemml-cursor-pointer gemml-text-primary">
							{__('…or upload a CSV file', 'gem-multilingual')}
							<input type="file" accept=".csv,.txt" onChange={onFile} className="gemml-hidden" />
						</label>
						<label className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-label">
							<input
								type="checkbox"
								checked={overwrite}
								onChange={(e) => {
									setOverwrite(e.target.checked);
									setReport(null);
								}}
							/>
							{__('Overwrite existing translations', 'gem-multilingual')}
						</label>
					</div>
				</div>
			)}

			{/* ---- Step 3: review ---- */}
			{!finished && step === 3 && report && (
				<div>
					<p className="gemml-m-0 gemml-mb-4 gemml-text-sm gemml-text-ink">
						{sprintf(
							/* translators: 1: ready count, 2: total rows read. */
							__('%1$d of %2$d rows are ready to import.', 'gem-multilingual'),
							ready,
							report.counts.rows
						)}
					</p>

					{Object.keys(ISSUE_LABELS).map((type) => {
						const count = report.counts[type] || 0;
						if (!count) return null;
						return (
							<details key={type} className="gemml-mb-2 gemml-rounded gemml-border gemml-border-line gemml-px-3 gemml-py-2 gemml-text-xs">
								<summary className="gemml-cursor-pointer gemml-text-label">
									<strong>{count}</strong> · {ISSUE_LABELS[type]()}
								</summary>
								<ul className="gemml-m-0 gemml-mt-2 gemml-list-none gemml-p-0">
									{(report.issues[type] || []).map((it, i) => (
										<li key={`${it.id}-${i}`} className="gemml-border-t gemml-border-line gemml-py-1.5">
											<div className="gemml-text-muted">#{it.id} {it.source}</div>
											{it.target && <div className="gemml-text-ink">{it.target}</div>}
											{it.detail && <div className="gemml-font-mono gemml-text-red-600">{__('Lost:', 'gem-multilingual')} {it.detail}</div>}
										</li>
									))}
									{count > (report.issues[type] || []).length && (
										<li className="gemml-pt-1.5 gemml-text-muted">
											{sprintf(
												/* translators: %d: number of rows not listed. */
												__('…and %d more', 'gem-multilingual'),
												count - (report.issues[type] || []).length
											)}
										</li>
									)}
								</ul>
							</details>
						);
					})}

					{ready === 0 && (
						<p className="gemml-mb-0 gemml-mt-3 gemml-text-sm gemml-text-red-600">
							{__('Nothing can be imported. Go back and check the pasted CSV.', 'gem-multilingual')}
						</p>
					)}
				</div>
			)}
		</Modal>
	);
}
