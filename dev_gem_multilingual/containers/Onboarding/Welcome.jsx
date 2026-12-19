import { __ } from '@wordpress/i18n';

import Button from '../../components/Button';
import Icon from '../../components/Icon';
import Logo from './Logo';

// Each capability renders as an icon feature-card; `icon` is a dashicon.
const CAPABILITIES = [
	{ icon: 'translation', tone: 'primary', label: () => __('Posts & pages', 'gem-multilingual'), note: () => __('Side-by-side editor', 'gem-multilingual') },
	{ icon: 'superhero-alt', tone: 'violet', label: () => __('AI translation', 'gem-multilingual'), note: () => __('One click, your tone', 'gem-multilingual') },
	{ icon: 'admin-site-alt3', tone: 'success', label: () => __('Language URLs', 'gem-multilingual'), note: () => __('/fr/, /de/ and more', 'gem-multilingual') },
	{ icon: 'menu', tone: 'warning', label: () => __('Menus & strings', 'gem-multilingual'), note: () => __('Theme and plugin labels', 'gem-multilingual') },
	{ icon: 'database', tone: 'primary', label: () => __('Translation memory', 'gem-multilingual'), note: () => __('Never translate twice', 'gem-multilingual') },
	{ icon: 'search', tone: 'success', label: () => __('SEO ready', 'gem-multilingual'), note: () => __('Hreflang & translated meta', 'gem-multilingual') },
];

// Full literal class strings per tone so Tailwind's JIT keeps them.
const TONE_CHIP = {
	primary: 'gemml-bg-primary-light gemml-text-primary',
	violet: 'gemml-bg-[#7c5cff]/10 gemml-text-[#7c5cff]',
	success: 'gemml-bg-success-light gemml-text-success',
	warning: 'gemml-bg-warning-light gemml-text-warning',
};

function CapabilityCard({ c }) {
	return (
		<div className="gemml-flex gemml-w-[230px] gemml-shrink-0 gemml-items-center gemml-gap-3 gemml-rounded-md gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-p-3.5 gemml-text-left gemml-transition-all gemml-duration-300 hover:gemml-border-primary">
			<span className={`gemml-flex gemml-h-9 gemml-w-9 gemml-shrink-0 gemml-items-center gemml-justify-center gemml-rounded-md ${TONE_CHIP[c.tone]}`}>
				<span className={`dashicons dashicons-${c.icon}`} style={{ width: 18, height: 18, fontSize: 18 }} aria-hidden="true" />
			</span>
			<span className="gemml-min-w-0">
				<span className="gemml-block gemml-text-[13.5px] gemml-font-semibold gemml-text-ink">{c.label()}</span>
				<span className="gemml-block gemml-text-xs gemml-text-description">{c.note()}</span>
			</span>
		</div>
	);
}

// The list renders twice back-to-back so the CSS animation loops 0 → -50% seamlessly.
function MarqueeRow({ reverse }) {
	return (
		<div className={`gemml-marquee-row${reverse ? ' gemml-marquee-row--reverse' : ''}`}>
			<div className="gemml-marquee-track">
				{[...CAPABILITIES, ...CAPABILITIES].map((c, i) => (
					<CapabilityCard key={i} c={c} />
				))}
			</div>
		</div>
	);
}

export default function Welcome({ onStart, onSkip, skipping }) {
	return (
		<div className="gemml-relative gemml-flex gemml-min-h-full gemml-flex-col gemml-items-center gemml-justify-center gemml-overflow-hidden gemml-px-6 gemml-py-16 gemml-text-center">
			{/* Soft ambient backdrop — a primary glow up top fading into the page. */}
			<div
				aria-hidden="true"
				className="gemml-pointer-events-none gemml-absolute gemml-inset-x-0 gemml-top-0 gemml-h-[420px]"
				style={{ background: 'radial-gradient(680px 320px at 50% -40px, color-mix(in srgb, var(--gemml-primary-color) 14%, transparent), transparent 70%)' }}
			/>

			<div className="gemml-relative gemml-z-[1] gemml-w-full gemml-max-w-[1200px]">
				<Logo className="gemml-mb-9 gemml-justify-center" />

				<h1 className="gemml-m-0 gemml-mt-6 gemml-text-[32px] gemml-font-bold gemml-leading-[1.1] gemml-tracking-tight gemml-text-heading">
					{__('Reach every reader.', 'gem-multilingual')}{' '}
					<span className="gemml-text-primary">{__('In their language.', 'gem-multilingual')}</span>
				</h1>
				<p className="gemml-mx-auto gemml-mb-0 gemml-mt-5 gemml-max-w-[760px] gemml-text-base gemml-leading-relaxed gemml-text-description">
					{__('GemMultilingual makes your WordPress site multilingual without slowing it down — translate posts, menus and strings by hand or with AI. Let’s set up your languages.', 'gem-multilingual')}
				</p>

				{/* Decorative, auto-scrolling — hidden from the accessibility tree. */}
				<div className="gemml-mx-auto gemml-mt-10 gemml-flex gemml-max-w-[1200px] gemml-flex-col gemml-gap-3" aria-hidden="true">
					<MarqueeRow />
					<MarqueeRow reverse />
				</div>

				<div className="gemml-mt-11 gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-center gemml-gap-3">
					<Button size="lg" onClick={onStart}>
						{__('Start setup', 'gem-multilingual')}
						<Icon name="chevron" size={16} />
					</Button>
					<Button size="lg" variant="ghost" onClick={onSkip} loading={skipping}>
						{__('I’ll explore on my own', 'gem-multilingual')}
					</Button>
				</div>
			</div>
		</div>
	);
}
