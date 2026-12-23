import React from 'react';
import { __, sprintf } from '@wordpress/i18n';

import { Select } from './ui/Select';
import { cx } from './ui/cx';

const PER_PAGE_OPTIONS = [10, 15, 20, 25, 30, 50];

// 1 2 3 … 10 | 1 … 8 9 10 | 1 … 4 5 6 … 10 (same windowing as GemCRM).
function pageWindow(page, totalPages) {
	if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
	if (page <= 3) return [1, 2, 3, '…', totalPages];
	if (page >= totalPages - 2) return [1, '…', totalPages - 2, totalPages - 1, totalPages];
	return [1, '…', page - 1, page, page + 1, '…', totalPages];
}

const Chevron = ({ dir }) => (
	<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<path d={dir === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
	</svg>
);

const navBtn =
	'gemml-bare gemml-flex gemml-h-[30px] gemml-w-[30px] gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded gemml-border-0 gemml-bg-body gemml-p-0 gemml-text-muted hover:gemml-bg-primary hover:gemml-text-white';

/**
 * Table footer: "Showing result X out of Y", rows-per-page select and numbered
 * pages with prev/next. Mirrors GemCRM's ListTable footer.
 *
 * `shown` is the number of rows on the current page; omit `onPerPage` to hide
 * the rows-per-page select (e.g. when the page size is fixed).
 */
export default function Pagination({ total = 0, shown = 0, page = 1, perPage = 10, onPage, onPerPage, className = '' }) {
	if (total <= 0) return null;

	const totalPages = Math.max(1, Math.ceil(total / perPage));
	const options = PER_PAGE_OPTIONS.includes(perPage) ? PER_PAGE_OPTIONS : [...PER_PAGE_OPTIONS, perPage].sort((a, b) => a - b);

	return (
		<div className={cx('gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-4 gemml-border-0 gemml-border-t gemml-border-solid gemml-border-line gemml-px-1 gemml-pt-4 gemml-mt-3 gemml-text-sm gemml-text-ink', className)}>
			<span>
				{sprintf(
					/* translators: 1: rows on this page, 2: total rows. */
					__('Showing result %1$d out of %2$d', 'gem-multilingual'),
					shown,
					total
				)}
			</span>

			{(total > Math.min(...options) || totalPages > 1) && (
				<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-6">
					{onPerPage && (
						<div className="gemml-flex gemml-items-center gemml-gap-3">
							<span className="gemml-text-muted">{__('Rows per page', 'gem-multilingual')}</span>
							<Select
								className="gemml-w-[110px]"
								value={perPage}
								isSearchable={false}
								menuPlacement="top"
								onChange={(e) => onPerPage(Number(e.target.value))}
							>
								{options.map((n) => (
									<option key={n} value={n}>{n}</option>
								))}
							</Select>
						</div>
					)}

					{totalPages > 1 && (
						<div className="gemml-flex gemml-items-center gemml-gap-2">
							{page > 1 && (
								<button type="button" className={navBtn} aria-label={__('Previous page', 'gem-multilingual')} onClick={() => onPage(page - 1)}>
									<Chevron dir="left" />
								</button>
							)}
							<ul className="gemml-m-0 gemml-flex gemml-list-none gemml-items-center gemml-gap-2.5 gemml-p-1">
								{pageWindow(page, totalPages).map((p, i) =>
									p === '…' ? (
										<li key={`dots-${i}`} className="gemml-m-0 gemml-px-3 gemml-text-muted gemml-pointer-events-none">…</li>
									) : (
										<li key={p} className="gemml-m-0">
											<button
												type="button"
												aria-current={p === page ? 'page' : undefined}
												onClick={() => p !== page && onPage(p)}
												className={cx(
													'gemml-bare gemml-h-[30px] gemml-min-w-[34px] gemml-rounded gemml-border gemml-border-solid gemml-px-2 gemml-text-sm gemml-font-medium',
													p === page
														? 'gemml-cursor-default gemml-border-primary gemml-bg-primary gemml-text-white'
														: 'gemml-cursor-pointer gemml-border-line gemml-bg-surface gemml-text-ink hover:gemml-bg-body'
												)}
											>
												{p}
											</button>
										</li>
									)
								)}
							</ul>
							{page < totalPages && (
								<button type="button" className={navBtn} aria-label={__('Next page', 'gem-multilingual')} onClick={() => onPage(page + 1)}>
									<Chevron dir="right" />
								</button>
							)}
						</div>
					)}
				</div>
			)}
		</div>
	);
}
