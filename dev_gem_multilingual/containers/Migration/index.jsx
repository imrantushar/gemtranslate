import { useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { PageSkeleton } from '../../components/Skeleton';
import { useMigrationDetect, useRunMigration } from '../../hooks/useMigration';
import { formatErrorMessage } from '../../lib/format';

const SOURCES = [
	{ key: 'wpml', label: 'WPML', hint: () => __('Imports languages and post translations from icl_translations.', 'gem-multilingual') },
	{ key: 'polylang', label: 'Polylang', hint: () => __('Imports languages and post translations from the language taxonomy.', 'gem-multilingual') },
	{ key: 'translatepress', label: 'TranslatePress', hint: () => __('Imports translated UI strings from trp_dictionary tables.', 'gem-multilingual') },
];

export default function MigrationPage() {
	const detect = useMigrationDetect();
	const run = useRunMigration();
	const [results, setResults] = useState({});
	const [toast, setToast] = useState(null);

	if (detect.isLoading) return <PageSkeleton />;

	const onRun = async (source) => {
		if (!window.confirm(__('Run import? Existing translations may be overwritten.', 'gem-multilingual'))) return;
		try {
			const result = await run.mutateAsync(source);
			setResults((r) => ({ ...r, [source]: result }));
			setToast({
				tone: 'success',
				message: sprintf(
					/* translators: 1: posts imported, 2: strings imported. */
					__('Imported %1$d posts and %2$d strings.', 'gem-multilingual'),
					result.posts || 0,
					result.strings || 0
				),
			});
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<PageHeader
				title={__('Migration', 'gem-multilingual')}
				description={__('Import translations from other multilingual plugins.', 'gem-multilingual')}
			/>

			<div className="gemml-grid gemml-gap-6 md:gemml-grid-cols-3">
				{SOURCES.map((s) => {
					const detected = !!detect.data?.[s.key];
					const result = results[s.key];
					return (
						<Card key={s.key} title={s.label}>
							<p className="gemml-mb-3 gemml-text-xs gemml-text-muted">{s.hint()}</p>
							<div className="gemml-mb-4">
								{detected ? (
									<StatusPill tone="translated">{__('Detected', 'gem-multilingual')}</StatusPill>
								) : (
									<StatusPill tone="none">{__('Not detected', 'gem-multilingual')}</StatusPill>
								)}
							</div>
							<Button onClick={() => onRun(s.key)} loading={run.isPending} disabled={!detected}>
								{__('Run import', 'gem-multilingual')}
							</Button>
							{result && (
								<div className="gemml-mt-3 gemml-rounded gemml-bg-body gemml-p-2 gemml-text-xs gemml-text-label">
									<div>{__('Languages:', 'gem-multilingual')} <strong>{result.languages}</strong></div>
									<div>{__('Posts:', 'gem-multilingual')} <strong>{result.posts}</strong></div>
									<div>{__('Strings:', 'gem-multilingual')} <strong>{result.strings}</strong></div>
									<div>{__('Skipped:', 'gem-multilingual')} <strong>{result.skipped}</strong></div>
									{result.errors?.length > 0 && (
										<div className="gemml-mt-2 gemml-text-danger">{result.errors[0]}</div>
									)}
								</div>
							)}
						</Card>
					);
				})}
			</div>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
