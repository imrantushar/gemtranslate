import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';

import { pickImage } from '../../lib/media';

/** True when a tokenised source has real text, not just `{N}` markup tokens. */
export const hasText = (source) => String(source || '').replace(/\{\d+\}/g, '').trim() !== '';

/**
 * One image on the page. The source image is shown for reference; the
 * translation is a replacement image for this language, picked from the media
 * library. An empty choice means the page keeps showing the source image.
 *
 * Shared by the Blocks, Simple and Advanced editors.
 */
export default function ImageRow({ label, type, source, count = 1, draft, onChange, onNotify }) {
	const filled = draft.trim() !== '';

	const choose = async () => {
		const url = await pickImage();
		if (url) onChange(url);
		else if (!window.wp?.media) {
			onNotify?.({ tone: 'error', message: __('The media library is not available on this screen.', 'gem-multilingual') });
		}
	};

	const secondary =
		'gemml-bare gemml-cursor-pointer gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-px-3 gemml-py-1.5 gemml-text-xs gemml-text-label hover:gemml-bg-body';

	return (
		<div className="gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-p-3">
			<div className="gemml-mb-2 gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2 gemml-text-xs">
				<code title={type}>{label}</code>
				{count > 1 && (
					<span className="gemml-text-muted">
						{sprintf(
							/* translators: %d: number of places the same image is used. */
							__('used %d×', 'gem-multilingual'),
							count
						)}
					</span>
				)}
				<span
					className={clsx(
						'gemml-ml-auto gemml-rounded gemml-px-2 gemml-py-0.5',
						filled ? 'gemml-bg-emerald-100 gemml-text-emerald-800' : 'gemml-bg-body gemml-text-muted'
					)}
				>
					{filled ? __('Custom image', 'gem-multilingual') : __('Same as source', 'gem-multilingual')}
				</span>
			</div>
			<div className="gemml-grid gemml-grid-cols-1 lg:gemml-grid-cols-2 gemml-gap-3">
				<ImageBox url={source} label={__('Source image', 'gem-multilingual')} />
				<div className="gemml-flex gemml-flex-col gemml-gap-2">
					<ImageBox
						url={draft}
						label={__('Image for this language', 'gem-multilingual')}
						empty={__('No replacement. The source image is shown.', 'gem-multilingual')}
					/>
					<div className="gemml-flex gemml-flex-wrap gemml-gap-2">
						<button type="button" onClick={choose} className={secondary}>
							{filled ? __('Change image', 'gem-multilingual') : __('Choose image', 'gem-multilingual')}
						</button>
						{filled && (
							<button type="button" onClick={() => onChange('')} className={secondary}>
								{__('Use source image', 'gem-multilingual')}
							</button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

function ImageBox({ url, label, empty }) {
	return (
		<div>
			<div className="gemml-mb-1 gemml-text-xs gemml-text-muted">{label}</div>
			<div className="gemml-flex gemml-min-h-[120px] gemml-items-center gemml-justify-center gemml-rounded-md gemml-border gemml-border-dashed gemml-border-line gemml-bg-body gemml-p-2">
				{url ? (
					<img src={url} alt="" className="gemml-max-h-48 gemml-max-w-full gemml-rounded gemml-object-contain" />
				) : (
					<span className="gemml-px-2 gemml-text-center gemml-text-xs gemml-text-muted">{empty}</span>
				)}
			</div>
		</div>
	);
}
