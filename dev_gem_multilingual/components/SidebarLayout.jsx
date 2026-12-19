import clsx from 'clsx';
import { __ } from '@wordpress/i18n';

import Icon from './Icon';

/**
 * Left navigation: icon, label and a one-line hint per entry. Horizontal and
 * scrollable below the `lg` breakpoint.
 */
export function SidebarNav({ items, active, onSelect, label }) {
	return (
		<nav
			aria-label={label || __('Sections', 'gem-multilingual')}
			className="gemml-flex gemml-gap-1 gemml-overflow-x-auto lg:gemml-flex-col"
		>
			{items.map((t) => {
				const on = t.key === active;
				return (
					<button
						key={t.key}
						type="button"
						onClick={() => onSelect(t.key)}
						aria-current={on ? 'page' : undefined}
						className={clsx(
							'gemml-bare gemml-flex gemml-flex-shrink-0 gemml-cursor-pointer gemml-items-center gemml-gap-3 gemml-rounded-lg gemml-border-0 gemml-px-3 gemml-py-2.5 gemml-text-left lg:gemml-w-full',
							on ? 'gemml-bg-navactive gemml-text-primary' : 'gemml-bg-transparent gemml-text-description hover:gemml-bg-body'
						)}
					>
						{t.icon && <Icon name={t.icon} size={18} />}
						<span className="gemml-min-w-0">
							<span className={clsx('gemml-block gemml-text-sm gemml-font-semibold', !on && 'gemml-text-ink')}>{t.label}</span>
							{t.hint && <span className="gemml-block gemml-text-xs">{t.hint}</span>}
						</span>
					</button>
				);
			})}
		</nav>
	);
}

/**
 * Right panel: heading and description (with optional actions beside them), a
 * rule, then the content. `divided` separates direct children with hairlines,
 * which is what settings rows want; tables bring their own.
 */
export function Panel({ title, description, actions, divided = false, children }) {
	return (
		<section className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-6 gemml-shadow-gemml">
			<div className="gemml-flex gemml-flex-wrap gemml-items-start gemml-justify-between gemml-gap-3">
				<div>
					<h2 className="gemml-m-0 gemml-text-xl gemml-font-semibold gemml-text-heading">{title}</h2>
					{description && (
						<p className="gemml-mb-0 gemml-mt-1 gemml-text-sm gemml-text-description">{description}</p>
					)}
				</div>
				{actions}
			</div>
			<div
				className={clsx(
					'gemml-mt-5 gemml-border-0 gemml-border-t gemml-border-solid gemml-border-divider',
					divided && 'gemml-divide-y gemml-divide-solid gemml-divide-divider'
				)}
			>
				{children}
			</div>
		</section>
	);
}

/** Sidebar on the left, content on the right; stacks on narrow screens. */
export default function SidebarLayout({ nav, children }) {
	return (
		<div className="gemml-grid gemml-items-start gemml-gap-6 lg:gemml-grid-cols-[280px_1fr]">
			<div className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-3 gemml-shadow-gemml">
				{nav}
			</div>
			<div className="gemml-min-w-0">{children}</div>
		</div>
	);
}
