import { useState } from 'react';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import Modal from '../../components/Modal';

/** Starting points offered when a page is switched to a custom layout. */
const START_OPTIONS = [
	{
		value: 'translated',
		label: __('Source with my translations', 'gem-multilingual'),
		hint: __('Copy the source page and apply the strings already translated for this language.', 'gem-multilingual'),
	},
	{
		value: 'source',
		label: __('Copy of the source page', 'gem-multilingual'),
		hint: __('An exact copy of the main-language page, untranslated.', 'gem-multilingual'),
	},
	{
		value: 'blank',
		label: __('Blank page', 'gem-multilingual'),
		hint: __('Start with empty content and build the page from scratch. The title is kept.', 'gem-multilingual'),
	},
];

/**
 * Compact layout-mode control: a two-option segmented switch.
 *   • Strings only  — translate text, layout follows the source
 *   • Custom layout — design a separate page in any editor
 *
 * The inactive option asks for confirmation before switching (custom layout
 * creates a shadow WP post, handled by the parent's onPromote callback). Context
 * for the active mode sits in the tooltips and a short hint beside the switch.
 */
export default function ModeSwitcher({
	mode,
	language,
	country,
	variantRow,
	onPromote,
	onDemote,
	isPromoting,
	isDemoting,
	startOptions = START_OPTIONS,
	customHint,
	chooserText,
	demoteConfirm,
}) {
	const variantLabel = country ? `${language} · ${country}` : language;
	const busy = isPromoting || isDemoting;
	const [chooserOpen, setChooserOpen] = useState(false);
	const [startFrom, setStartFrom] = useState(startOptions[0].value);

	const pick = (next) => {
		if (next === mode || busy) return;
		if (next === 'custom_layout') {
			setChooserOpen(true);
		} else {
			// eslint-disable-next-line no-alert
			if (!window.confirm(demoteConfirm || __('Discard the custom layout and revert to string-only translations? Stored strings are preserved.', 'gem-multilingual'))) return;
			onDemote();
		}
	};

	const options = [
		{
			value: 'string_only',
			label: __('Strings only', 'gem-multilingual'),
			hint: __('Translate text. Block layout, wrappers and inline tags follow the source automatically — best for most pages.', 'gem-multilingual'),
		},
		{
			value: 'custom_layout',
			label: __('Custom layout', 'gem-multilingual'),
			hint: customHint || __('Design a fully separate page in your editor (Gutenberg, Elementor, Beaver, Divi, Bricks) — best for country-specific landing pages.', 'gem-multilingual'),
		},
	];

	return (
		<div className="gemml-ml-auto gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
			<div className="gemml-inline-flex" role="group" aria-label={__('Layout mode', 'gem-multilingual')}>
				{options.map((o, i) => {
					const active = mode === o.value;
					return (
						<button
							key={o.value}
							type="button"
							title={o.hint}
							aria-pressed={active}
							disabled={busy}
							onClick={() => pick(o.value)}
							className={clsx(
								'gemml-bare gemml-cursor-pointer gemml-border gemml-px-3 gemml-py-1.5 gemml-text-sm',
								i === 0 ? 'gemml-rounded-l-md' : '-gemml-ml-px gemml-rounded-r-md',
								active
									? 'gemml-border-primary gemml-bg-primary gemml-text-white'
									: 'gemml-border-line gemml-bg-surface gemml-text-label hover:gemml-bg-body',
								busy && 'gemml-cursor-wait gemml-opacity-70'
							)}
						>
							{o.label}
						</button>
					);
				})}
			</div>
			{mode === 'custom_layout' && variantRow?.shadow_edit_url && (
				<a
					href={variantRow.shadow_edit_url}
					target="_blank"
					rel="noopener noreferrer"
					className="gemml-text-sm gemml-text-primary gemml-no-underline hover:gemml-underline"
				>
					{__('Open in editor →', 'gem-multilingual')}
				</a>
			)}
			<Modal
				open={chooserOpen}
				size="sm"
				title={__('Create custom layout', 'gem-multilingual')}
				subtitle={variantLabel}
				onClose={() => setChooserOpen(false)}
				footer={(
					<>
						<button
							type="button"
							onClick={() => setChooserOpen(false)}
							className="gemml-bare gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-px-4 gemml-py-2 gemml-text-sm gemml-text-label hover:gemml-bg-body"
						>
							{__('Cancel', 'gem-multilingual')}
						</button>
						<button
							type="button"
							onClick={() => {
								setChooserOpen(false);
								onPromote(startFrom);
							}}
							className="gemml-bare gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-primary gemml-bg-primary gemml-px-4 gemml-py-2 gemml-text-sm gemml-text-white"
						>
							{__('Create and edit', 'gem-multilingual')}
						</button>
					</>
				)}
			>
				<p className="gemml-m-0 gemml-mb-4 gemml-text-sm gemml-text-muted">
					{chooserText || __('Where should the new page start from? It opens in your normal WordPress editor.', 'gem-multilingual')}
				</p>
				<div className="gemml-flex gemml-flex-col gemml-gap-2" role="radiogroup">
					{startOptions.map((o) => (
						<label
							key={o.value}
							className={clsx(
								'gemml-flex gemml-cursor-pointer gemml-items-start gemml-gap-3 gemml-rounded-md gemml-border gemml-p-3',
								startFrom === o.value ? 'gemml-border-primary' : 'gemml-border-line'
							)}
						>
							<input
								type="radio"
								name="gemml-start-from"
								value={o.value}
								checked={startFrom === o.value}
								onChange={() => setStartFrom(o.value)}
								className="gemml-mt-1"
								style={{ appearance: 'auto', accentColor: 'var(--gemml-primary-color)' }}
							/>
							<span>
								<span className="gemml-block gemml-text-sm gemml-font-medium gemml-text-ink">{o.label}</span>
								<span className="gemml-block gemml-text-xs gemml-text-muted">{o.hint}</span>
							</span>
						</label>
					))}
				</div>
			</Modal>
		</div>
	);
}
