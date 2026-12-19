import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';

/**
 * Modal — mirrors GemCRM's ReactModal: dimmed overlay (above the wp-admin
 * menu/bar), 6px-radius panel, header with a bottom rule and a round close
 * button, scrolling 24px content area and a footer separated by a top rule.
 * Sizes follow GemCRM's small / medium / large widths.
 */
const WIDTH = {
	sm: 'gemml-w-[min(480px,calc(100vw-32px))]',
	md: 'gemml-w-[min(600px,calc(100vw-32px))]',
	lg: 'gemml-w-[min(1020px,calc(100vw-32px))]',
};

export default function Modal({ open, title, subtitle, onClose, children, footer, size = 'md' }) {
	useEffect(() => {
		if (!open) return undefined;
		const onKey = (e) => {
			if (e.key === 'Escape') onClose && onClose();
		};
		document.addEventListener('keydown', onKey);
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.removeEventListener('keydown', onKey);
			document.body.style.overflow = prevOverflow;
		};
	}, [open, onClose]);

	if (!open) return null;

	// Render at the app root rather than where the modal is declared: a parent
	// with its own stacking context (e.g. the sticky editor header) would
	// otherwise keep the overlay underneath the top navigation. The root keeps
	// the Tailwind `important` scope, so document.body would lose the styles.
	const mountNode = document.getElementById('gem-multilingual-admin-root') || document.body;

	return createPortal(
		<div
			className="gemml-fixed gemml-inset-0 gemml-flex gemml-justify-center gemml-overflow-y-auto gemml-p-4"
			style={{ zIndex: 100000, background: 'rgba(35, 40, 45, 0.62)' }}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label={typeof title === 'string' ? title : undefined}
				className={clsx(
					'gemml-relative gemml-mb-4 gemml-mt-[50px] gemml-flex gemml-h-fit gemml-max-h-[calc(100vh-90px)] gemml-flex-col gemml-rounded-md gemml-bg-surface',
					WIDTH[size] || WIDTH.md
				)}
				style={{ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)' }}
			>
				{title && (
					<header className="gemml-mx-6 gemml-flex gemml-flex-shrink-0 gemml-items-center gemml-justify-between gemml-gap-3 gemml-border-b gemml-border-line gemml-py-5">
						<div className="gemml-min-w-0">
							<h3 className="gemml-m-0 gemml-text-lg gemml-font-medium gemml-text-ink">{title}</h3>
							{subtitle && <p className="gemml-m-0 gemml-mt-1 gemml-text-xs gemml-text-muted">{subtitle}</p>}
						</div>
						<button
							type="button"
							onClick={onClose}
							aria-label={__('Close', 'gem-multilingual')}
							className="gemml-bare gemml-flex gemml-h-7 gemml-w-7 gemml-flex-shrink-0 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded-full gemml-border gemml-border-solid gemml-border-line gemml-bg-secondary gemml-p-0 gemml-leading-none gemml-text-ink gemml-transition-all hover:gemml-border-primary hover:gemml-text-primary"
						>
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
								<path d="M18 6 6 18M6 6l12 12" />
							</svg>
						</button>
					</header>
				)}
				<div className="gemml-min-h-0 gemml-flex-1 gemml-overflow-y-auto gemml-p-6">{children}</div>
				{footer && (
					<footer className="gemml-flex gemml-flex-shrink-0 gemml-justify-end gemml-gap-3 gemml-border-t gemml-border-line gemml-px-4 gemml-py-5">
						{footer}
					</footer>
				)}
			</div>
		</div>,
		mountNode
	);
}
