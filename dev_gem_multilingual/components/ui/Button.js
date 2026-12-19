import React from 'react';
import { cx } from './cx';

/**
 * Button variants, mirroring GemCRM's ui/Button.js palette and sizing 1:1:
 *   primary   — bg primary, hover opacity 0.9
 *   secondary — surface bg, ink text, primary border/text on hover
 *   light     — primary-light bg, primary text
 *   danger    — outline danger
 *   success   — solid success
 *   ghost     — transparent, no border
 */
const VARIANTS = {
	primary: 'gemml-bg-primary gemml-text-white gemml-border gemml-border-primary hover:gemml-opacity-90 gemml-border-none',
	secondary: 'gemml-bg-surface gemml-border gemml-border-line gemml-text-ink hover:gemml-border-primary hover:gemml-text-primary',
	light: 'gemml-bg-primary-light gemml-border gemml-border-primary-light gemml-text-primary hover:gemml-opacity-90 gemml-border-none',
	danger: 'gemml-bg-surface gemml-border gemml-border-line gemml-text-danger hover:gemml-bg-danger-light hover:gemml-border-danger',
	success: 'gemml-bg-success gemml-text-white gemml-border gemml-border-success hover:gemml-opacity-90',
	ghost: 'gemml-bg-transparent gemml-border gemml-border-transparent gemml-text-muted hover:gemml-bg-body hover:gemml-text-ink',
};

const SIZES = {
	sm: 'gemml-h-8 gemml-px-3 gemml-text-xs',
	md: 'gemml-h-10 gemml-px-4 gemml-text-sm',
	lg: 'gemml-h-12 gemml-px-6 gemml-text-base',
};

const Spinner = () => (
	<span className="gemml-inline-block gemml-w-4 gemml-h-4 gemml-border-2 gemml-border-current gemml-border-t-transparent gemml-rounded-full gemml-animate-spin" />
);

export const Button = React.forwardRef(
	({ as: Tag = 'button', variant = 'secondary', size = 'md', className = '', children, type = 'button', loading = false, disabled, ...rest }, ref) => {
		const tagProps = Tag === 'button' ? { type, disabled: disabled || loading } : {};
		return (
			<Tag
				ref={ref}
				{...tagProps}
				className={cx(
					'gemml-relative gemml-inline-flex gemml-items-center gemml-cursor-pointer gemml-justify-center gemml-gap-2 gemml-rounded gemml-font-medium gemml-font-sans gemml-transition-colors',
					'disabled:gemml-opacity-50 disabled:gemml-cursor-not-allowed gemml-no-underline hover:gemml-no-underline',
					VARIANTS[variant] || VARIANTS.secondary,
					SIZES[size] || SIZES.md,
					className,
				)}
				{...rest}
			>
				<span className={cx('gemml-inline-flex gemml-items-center gemml-gap-2', loading && 'gemml-invisible')}>
					{children}
				</span>
				{loading && (
					<span className="gemml-absolute gemml-inset-0 gemml-inline-flex gemml-items-center gemml-justify-center">
						<Spinner />
					</span>
				)}
			</Tag>
		);
	},
);
Button.displayName = 'Button';

/** Square icon-only button. */
export const IconButton = React.forwardRef(
	({ variant = 'ghost', size = 'md', className = '', children, icon, type = 'button', 'aria-label': ariaLabel, ...rest }, ref) => {
		const dim = size === 'sm' ? 'gemml-h-8 gemml-w-8' : size === 'lg' ? 'gemml-h-12 gemml-w-12' : 'gemml-h-10 gemml-w-10';
		return (
			<button
				ref={ref}
				type={type}
				aria-label={ariaLabel}
				className={cx(
					'gemml-inline-flex gemml-items-center gemml-justify-center gemml-rounded gemml-font-sans gemml-transition-colors',
					'disabled:gemml-opacity-50 disabled:gemml-cursor-not-allowed',
					VARIANTS[variant] || VARIANTS.ghost,
					dim,
					className,
				)}
				{...rest}
			>
				{icon || children}
			</button>
		);
	},
);
IconButton.displayName = 'IconButton';
