import clsx from 'clsx';

/** Single pulsing placeholder bar. */
export function Skeleton({ className }) {
	return <div aria-hidden="true" className={clsx('gemml-animate-pulse gemml-rounded gemml-bg-line gemml-h-4', className)} />;
}

// Varied widths so rows don't look like a barcode.
const WIDTHS = ['gemml-w-3/4', 'gemml-w-1/2', 'gemml-w-2/3', 'gemml-w-1/3', 'gemml-w-5/6'];

/** List-table placeholder: header band + rows (GemCRM's TableSkeleton). */
export function TableSkeleton({ rows = 5, columns = 4 }) {
	return (
		<div role="status" aria-busy="true" aria-live="polite">
			<div className="gemml-flex gemml-gap-4 gemml-rounded gemml-bg-body gemml-px-3 gemml-py-4">
				{Array.from({ length: columns }).map((_, c) => (
					<Skeleton key={c} className="gemml-h-3.5 gemml-flex-1" />
				))}
			</div>
			{Array.from({ length: rows }).map((_, r) => (
				<div key={r} className="gemml-flex gemml-items-center gemml-gap-4 gemml-border-b gemml-border-line gemml-px-3 gemml-py-4">
					{Array.from({ length: columns }).map((_, c) => (
						<div key={c} className="gemml-flex-1">
							<Skeleton className={WIDTHS[(r + c) % WIDTHS.length]} />
						</div>
					))}
				</div>
			))}
		</div>
	);
}

/** Form / panel placeholder: label + field pairs. */
export function FormSkeleton({ fields = 4 }) {
	return (
		<div role="status" aria-busy="true" aria-live="polite" className="gemml-flex gemml-flex-col gemml-gap-5">
			{Array.from({ length: fields }).map((_, i) => (
				<div key={i} className="gemml-flex gemml-flex-col gemml-gap-2">
					<Skeleton className="gemml-h-3 gemml-w-24" />
					<Skeleton className="gemml-h-10 gemml-w-full" />
				</div>
			))}
		</div>
	);
}

/** Whole-page placeholder: heading + description, optional stat cards, then a table card. */
export function PageSkeleton({ stats = 0, rows = 5, columns = 4 }) {
	return (
		<div role="status" aria-busy="true" aria-live="polite">
			<div className="gemml-mb-6 gemml-flex gemml-flex-col gemml-gap-2">
				<Skeleton className="gemml-h-6 gemml-w-48" />
				<Skeleton className="gemml-h-3.5 gemml-w-80 gemml-max-w-full" />
			</div>
			{stats > 0 && (
				<div className="gemml-mb-4 gemml-grid gemml-grid-cols-2 gemml-gap-4 md:gemml-grid-cols-4">
					{Array.from({ length: stats }).map((_, i) => (
						<div key={i} className="gemml-flex gemml-flex-col gemml-gap-3 gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-5">
							<Skeleton className="gemml-h-3.5 gemml-w-1/2" />
							<Skeleton className="gemml-h-8 gemml-w-1/3" />
							<Skeleton className="gemml-h-3 gemml-w-2/3" />
						</div>
					))}
				</div>
			)}
			<div className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-6">
				<TableSkeleton rows={rows} columns={columns} />
			</div>
		</div>
	);
}
