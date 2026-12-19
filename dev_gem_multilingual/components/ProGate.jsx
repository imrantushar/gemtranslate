import { useRef, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import { hasFeature } from '../hooks/useFeatures';
import { getProFeature, UPGRADE_URL } from '../lib/proFeatures';
import Icon from './Icon';
import Card from './Card';

const ORANGE = 'gemml-bg-[#F97316] hover:gemml-bg-[#ea6a0c]';

/** Orange "Upgrade to Pro" button — GemCRM's promo CTA. */
export function UpgradeButton({ children, className = '' }) {
	return (
		<a
			href={UPGRADE_URL}
			target="_blank"
			rel="noopener noreferrer"
			className={`gemml-inline-flex gemml-w-fit gemml-items-center gemml-gap-2 gemml-rounded gemml-px-4 gemml-py-2.5 gemml-text-sm gemml-font-medium gemml-text-white gemml-no-underline visited:gemml-text-white hover:gemml-text-white ${ORANGE} ${className}`}
		>
			<Icon name="crown" size={14} />
			{children || __('Upgrade to Pro', 'gem-multilingual')}
		</a>
	);
}

/** Small orange "PRO" pill with a crown, for sidebar items and tabs. */
export function ProBadge() {
	return (
		<span className="gemml-ml-auto gemml-inline-flex gemml-items-center gemml-gap-1 gemml-rounded gemml-bg-[#F97316] gemml-px-1.5 gemml-py-0.5 gemml-text-[10px] gemml-font-semibold gemml-uppercase gemml-leading-none gemml-text-white">
			<Icon name="crown" size={10} />
			{__('Pro', 'gem-multilingual')}
		</span>
	);
}

/**
 * Hover tooltip for a locked control: feature name, Pro badge, blurb and an
 * "Upgrade Now" button (GemCRM's ProUpgradeTooltip).
 */
export function ProUpgradeTooltip({ name, description, children }) {
	const [show, setShow] = useState(false);
	const timer = useRef(null);
	const open = () => {
		clearTimeout(timer.current);
		setShow(true);
	};
	const close = () => {
		timer.current = setTimeout(() => setShow(false), 120);
	};

	return (
		<span className="gemml-relative gemml-inline-flex" onMouseEnter={open} onMouseLeave={close}>
			{children}
			{show && (
				<span
					className="gemml-absolute gemml-bottom-7 gemml-right-0 gemml-flex gemml-w-[220px] gemml-flex-col gemml-items-center gemml-gap-3 gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-4"
					style={{ zIndex: 10000, boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }}
					onMouseEnter={open}
					onMouseLeave={close}
				>
					<span className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-center gemml-gap-2">
						<strong className="gemml-text-center gemml-text-base gemml-text-ink">{name}</strong>
						<ProBadge />
					</span>
					<span className="gemml-text-center gemml-text-sm gemml-text-muted">
						{description || __('Upgrade to unlock this feature!', 'gem-multilingual')}
					</span>
					<a
						href={UPGRADE_URL}
						target="_blank"
						rel="noopener noreferrer"
						className="gemml-flex gemml-h-9 gemml-w-full gemml-items-center gemml-justify-center gemml-rounded gemml-bg-primary gemml-text-sm gemml-font-medium gemml-text-white gemml-no-underline visited:gemml-text-white hover:gemml-text-white hover:gemml-opacity-90"
					>
						{__('Upgrade Now', 'gem-multilingual')}
					</a>
				</span>
			)}
		</span>
	);
}

/**
 * Compact promo card for a Pro section inside a page (e.g. Settings).
 */
export function UpsellCard({ title, description }) {
	return (
		<Card>
			<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-4">
				<div className="gemml-flex gemml-items-start gemml-gap-4">
					<span className="gemml-flex gemml-h-10 gemml-w-10 gemml-flex-shrink-0 gemml-items-center gemml-justify-center gemml-rounded gemml-bg-primary-light gemml-text-primary">
						<Icon name="crown" size={18} />
					</span>
					<div>
						<div className="gemml-flex gemml-items-center gemml-gap-2">
							<h3 className="gemml-m-0 gemml-text-base gemml-font-semibold gemml-text-ink">
								{title || __('This is a Pro feature', 'gem-multilingual')}
							</h3>
							<ProBadge />
						</div>
						{description && (
							<p className="gemml-m-0 gemml-mt-1 gemml-max-w-xl gemml-text-sm gemml-text-muted">{description}</p>
						)}
					</div>
				</div>
				<UpgradeButton />
			</div>
		</Card>
	);
}

/**
 * Full-page promo (GemCRM "Unlock X with Pro"): headline + upgrade button,
 * a grid of benefit cards, and a closing call to action.
 */
export function ProPromo({ feature, header, title, description }) {
	const info = getProFeature(feature) || {};
	const name = header || title || info.title;
	const body = description || info.description;
	const items = info.items || [];

	return (
		<div className="gemml-mx-auto gemml-max-w-[1200px]">
			<div className="gemml-mb-8 gemml-flex gemml-flex-wrap gemml-items-start gemml-justify-between gemml-gap-8">
				<div className="gemml-max-w-[760px]">
					<h1 className="gemml-m-0 gemml-mb-1 gemml-text-xl gemml-font-semibold gemml-text-ink">
						{sprintf(
							/* translators: %s: feature name. */
							__('Unlock %s with GemMultilingual Pro', 'gem-multilingual'),
							name
						)}
					</h1>
					{body && <p className="gemml-m-0 gemml-text-sm gemml-text-muted">{body}</p>}
				</div>
				<UpgradeButton />
			</div>

			{items.length > 0 && (
				<div className="gemml-mb-8 gemml-grid gemml-grid-cols-1 gemml-gap-6 md:gemml-grid-cols-2 xl:gemml-grid-cols-3">
					{items.map((item) => (
						<div
							key={item.title}
							className="gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-6 gemml-transition-all gemml-duration-200 hover:gemml-border-primary"
						>
							<span className="gemml-mb-4 gemml-flex gemml-h-10 gemml-w-10 gemml-items-center gemml-justify-center gemml-rounded gemml-bg-primary-light gemml-text-primary">
								<Icon name={item.icon} size={20} />
							</span>
							<h3 className="gemml-m-0 gemml-mb-2 gemml-text-base gemml-font-semibold gemml-text-ink">{item.title}</h3>
							<p className="gemml-m-0 gemml-text-sm gemml-text-muted">{item.desc}</p>
						</div>
					))}
				</div>
			)}

			<div className="gemml-flex gemml-flex-col gemml-items-center gemml-justify-center gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-px-8 gemml-py-14 gemml-text-center">
				<span className="gemml-flex gemml-h-14 gemml-w-14 gemml-items-center gemml-justify-center gemml-rounded-full gemml-bg-primary-light gemml-text-primary">
					<Icon name="crown" size={26} />
				</span>
				<h2 className="gemml-m-0 gemml-my-3.5 gemml-text-3xl gemml-font-bold gemml-text-ink">
					{__('Ready to go further?', 'gem-multilingual')}
				</h2>
				<p className="gemml-m-0 gemml-mx-auto gemml-mb-8 gemml-max-w-[520px] gemml-text-base gemml-text-muted">
					{__('Upgrade to GemMultilingual Pro to unlock this and every other Pro feature.', 'gem-multilingual')}
				</p>
				<UpgradeButton />
			</div>
		</div>
	);
}

/**
 * Gate a whole page on a Pro feature flag. Renders `children` when the
 * feature is available, else the full-page promo.
 */
export default function ProGate({ feature, title, description, header, children }) {
	if (hasFeature(feature)) {
		return children;
	}
	return <ProPromo feature={feature} header={header} title={title} description={description} />;
}
