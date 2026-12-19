import { __, sprintf } from '@wordpress/i18n';

import { hasFeature } from '../hooks/useFeatures';
import { getProFeature } from '../lib/proFeatures';
import Icon from './Icon';
import Card from './Card';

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
			</div>
		</Card>
	);
}

/**
 * Full-page promo (GemCRM "Unlock X with Pro"): headline
 * and a grid of benefit cards.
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
