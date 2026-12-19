import { useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Card from '../../components/Card';
import Button from '../../components/Button';
import Toast from '../../components/Toast';
import StatusPill from '../../components/StatusPill';
import { FormSkeleton, TableSkeleton } from '../../components/Skeleton';
import { useRevision, useRevisions, useRevertRevision } from '../../hooks/useRevisions';
import { formatErrorMessage, truncate } from '../../lib/format';
import { statusLabel } from '../../lib/statusLabel';

export default function HistoryTab({ postId, targetLang }) {
	const list = useRevisions(postId, targetLang);
	const [selected, setSelected] = useState(null);
	const detail = useRevision(postId, targetLang, selected);
	const revert = useRevertRevision();
	const [toast, setToast] = useState(null);

	if (list.isLoading) return <FormSkeleton />;

	if (!list.data || list.data.length === 0) {
		return (
			<Card>
				<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
					{__('No revisions yet. Each save creates a new history entry (up to 20 per translation).', 'gem-multilingual')}
				</p>
			</Card>
		);
	}

	const onRevert = async () => {
		if (!selected) return;
		if (!window.confirm(__('Revert the live translation to this revision? The current version will be saved as a new revision.', 'gem-multilingual'))) return;
		try {
			await revert.mutateAsync({ postId, lang: targetLang, revisionId: selected });
			setToast({ tone: 'success', message: __('Reverted.', 'gem-multilingual') });
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		}
	};

	return (
		<>
			<div className="gemml-grid gemml-grid-cols-1 lg:gemml-grid-cols-2 gemml-gap-6">
				<Card padded={false} title={__('Revisions', 'gem-multilingual')}>
					<ul className="gemml-m-0 gemml-flex gemml-flex-col gemml-p-0 gemml-list-none">
						{list.data.map((rev) => (
							<li
								key={rev.revision_id}
								onClick={() => setSelected(rev.revision_id)}
								className={`gemml-cursor-pointer gemml-border-b gemml-border-line gemml-px-4 gemml-py-3 gemml-text-sm ${
									selected === rev.revision_id ? 'gemml-bg-blue-50' : 'hover:gemml-bg-body'
								}`}
							>
								<div className="gemml-flex gemml-items-center gemml-justify-between">
									<strong className="gemml-text-ink">#{rev.revision_id}</strong>
									<StatusPill tone={rev.status === 'publish' ? 'translated' : 'pending'}>{statusLabel(rev.status)}</StatusPill>
								</div>
								<div className="gemml-mt-1 gemml-text-xs gemml-text-muted">
									{rev.created_at}
									{rev.author?.name && (
										<>
											{' · '}{rev.author.name}
										</>
									)}
								</div>
								<div className="gemml-mt-1 gemml-text-xs">
									{rev.title_preview
										? truncate(rev.title_preview, 80)
										: rev.note === 'string_fields'
											? __('Strings only — field translations', 'gem-multilingual')
											: __('(no title)', 'gem-multilingual')}
								</div>
								<div className="gemml-mt-1 gemml-text-xs gemml-text-muted">
									{sprintf(/* translators: %d: byte length. */ __('%d chars', 'gem-multilingual'), rev.content_size)}
								</div>
							</li>
						))}
					</ul>
				</Card>

				<Card title={selected ? sprintf(/* translators: %d: revision id. */ __('Revision #%d', 'gem-multilingual'), selected) : __('Pick a revision', 'gem-multilingual')}>
					{!selected ? (
						<p className="gemml-m-0 gemml-text-sm gemml-text-muted">
							{__('Select a revision from the list to view its contents.', 'gem-multilingual')}
						</p>
					) : detail.isLoading ? (
						<TableSkeleton />
					) : !detail.data ? (
						<p className="gemml-text-danger">{__('Revision not available.', 'gem-multilingual')}</p>
					) : (
						<div className="gemml-flex gemml-flex-col gemml-gap-3 gemml-text-sm">
							<div>
								<div className="gemml-text-xs gemml-text-muted gemml-mb-1">{__('Title', 'gem-multilingual')}</div>
								<div className="gemml-rounded gemml-bg-body gemml-px-3 gemml-py-2">{detail.data.title || '—'}</div>
							</div>
							<div>
								<div className="gemml-text-xs gemml-text-muted gemml-mb-1">{__('Excerpt', 'gem-multilingual')}</div>
								<div className="gemml-rounded gemml-bg-body gemml-px-3 gemml-py-2 gemml-whitespace-pre-wrap">{detail.data.excerpt || '—'}</div>
							</div>
							<div>
								<div className="gemml-text-xs gemml-text-muted gemml-mb-1">{__('Content', 'gem-multilingual')}</div>
								<pre className="gemml-max-h-72 gemml-overflow-auto gemml-rounded gemml-bg-body gemml-p-3 gemml-text-xs gemml-whitespace-pre-wrap">{detail.data.content || '—'}</pre>
							</div>
							<div className="gemml-flex gemml-justify-end">
								<Button onClick={onRevert} loading={revert.isPending}>
									{__('Revert to this revision', 'gem-multilingual')}
								</Button>
							</div>
						</div>
					)}
				</Card>
			</div>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</>
	);
}
