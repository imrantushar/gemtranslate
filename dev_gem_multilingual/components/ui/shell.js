import React from 'react';
import { cx } from './cx';
import { Button } from './Button';
import { __ } from '@wordpress/i18n';
import { statusLabel } from '../../lib/statusLabel';

/**
 * Page-level helpers, mirroring GemCRM's ui/shell.js: cards, section
 * headings, empty states, status pills, confirm modal.
 */

export const Card = ({ className = '', children, ...rest }) => (
	<div className={cx('gemml-bg-surface gemml-border gemml-border-edge gemml-rounded-lg gemml-p-5 gemml-shadow-gemml gemml-font-sans', className)} {...rest}>
		{children}
	</div>
);

export const SectionHeading = ({ className = '', children }) => (
	<h3 className={cx('gemml-text-lg gemml-font-semibold gemml-text-ink gemml-m-0 gemml-mb-4 gemml-font-sans gemml-leading-tight', className)}>{children}</h3>
);

export const EmptyState = ({ title, hint, action }) => (
	<div className="gemml-flex gemml-flex-col gemml-items-center gemml-justify-center gemml-text-center gemml-py-12 gemml-px-6 gemml-bg-surface gemml-border gemml-border-edge gemml-rounded-lg gemml-shadow-gemml gemml-font-sans">
		<p className="gemml-text-ink gemml-font-semibold gemml-text-base gemml-m-0">{title}</p>
		{hint && <p className="gemml-text-muted gemml-text-sm gemml-mt-2 gemml-max-w-md gemml-m-0">{hint}</p>}
		{action && <div className="gemml-mt-5">{action}</div>}
	</div>
);

/** Soft background + matching text color. Falls back to muted gray for unknown tones. */
const TONES = {
	draft: 'gemml-bg-body gemml-text-muted',
	pending: 'gemml-bg-warning-light gemml-text-warning',
	translated: 'gemml-bg-success-light gemml-text-success',
	publish: 'gemml-bg-success-light gemml-text-success',
	active: 'gemml-bg-success-light gemml-text-success',
	inactive: 'gemml-bg-body gemml-text-muted',
	failed: 'gemml-bg-danger-light gemml-text-danger',
	open: 'gemml-bg-primary-light gemml-text-primary',
	closed: 'gemml-bg-body gemml-text-muted',
	none: 'gemml-bg-body gemml-text-muted',
};

export const StatusBadge = ({ status }) => {
	const tone = TONES[status] || TONES.none;
	return (
		<span className={cx('gemml-inline-flex gemml-items-center gemml-px-2 gemml-py-0.5 gemml-rounded gemml-text-11 gemml-font-medium gemml-font-sans gemml-uppercase gemml-tracking-wide', tone)}>
			{statusLabel(status)}
		</span>
	);
};

export const ConfirmModal = ({ message, onConfirm, onCancel, confirmLabel = __('Confirm', 'gem-multilingual'), cancelLabel = __('Cancel', 'gem-multilingual'), confirmVariant = 'primary' }) => (
	<div className="gemml-fixed gemml-inset-0 gemml-z-[1000] gemml-flex gemml-items-center gemml-justify-center gemml-bg-black/40 gemml-font-sans" onClick={onCancel}>
		<div className="gemml-bg-surface gemml-rounded-lg gemml-shadow-xl gemml-w-full gemml-max-w-sm gemml-mx-4 gemml-p-6" onClick={(e) => e.stopPropagation()}>
			<p className="gemml-text-ink gemml-text-sm gemml-mb-6 gemml-leading-relaxed">{message}</p>
			<div className="gemml-flex gemml-gap-2 gemml-justify-end">
				<Button variant="ghost" onClick={onCancel}>{cancelLabel}</Button>
				<Button variant={confirmVariant} onClick={onConfirm}>{confirmLabel}</Button>
			</div>
		</div>
	</div>
);
