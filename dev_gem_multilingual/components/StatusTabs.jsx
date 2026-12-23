import clsx from 'clsx';

/**
 * Status filter tabs for a list-table toolbar (GemCRM's "All / Draft /
 * Pending" row). Sits on the left of `Table.Toolbar variant="tabs"`; the
 * active tab's underline overlaps the toolbar's bottom line.
 */
export default function StatusTabs({ tabs, value, onChange }) {
	return (
		<div role="tablist" className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-1">
			{tabs.map((tab) => {
				const active = tab.value === value;
				return (
					<button
						key={tab.value}
						type="button"
						role="tab"
						aria-selected={active}
						onClick={() => onChange(tab.value)}
						className={clsx(
							'gemml-bare gemml-flex gemml-cursor-pointer gemml-items-center gemml-gap-2 gemml-border-0 gemml-border-b-2 gemml-bg-transparent gemml-px-3.5 gemml-py-3 gemml-text-sm gemml-font-medium gemml-transition-colors',
							active
								? 'gemml-border-ink gemml-text-ink'
								: 'gemml-border-transparent gemml-text-muted hover:gemml-text-ink'
						)}
						style={{ borderBottomStyle: 'solid', marginBottom: -1 }}
					>
						{tab.label}
						{typeof tab.count === 'number' && (
							<span
								className={clsx(
									'gemml-rounded gemml-px-1.5 gemml-text-2xs',
									active ? 'gemml-bg-primary-light gemml-text-primary' : 'gemml-bg-body gemml-text-muted'
								)}
							>
								{tab.count}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}
