import React from 'react';
import { cx } from './cx';

/**
 * Form controls, mirroring GemCRM's ui/form.js look: 40px tall, 12px
 * h-padding, 4px radius, 1px line border, primary border on hover/focus, no
 * focus ring.
 */
const fieldBase =
	'gemml-block gemml-w-full gemml-rounded gemml-border gemml-border-line gemml-bg-surface gemml-text-sm gemml-text-ink gemml-font-sans ' +
	'placeholder:gemml-text-placeholder hover:gemml-border-primary focus:gemml-border-primary ' +
	'focus:gemml-outline-none focus:gemml-ring-0 gemml-transition-colors disabled:gemml-opacity-60 disabled:gemml-cursor-not-allowed';

export const Input = React.forwardRef(({ className = '', ...rest }, ref) => (
	<input ref={ref} className={cx(fieldBase, 'gemml-h-10 gemml-px-3', className)} {...rest} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef(({ className = '', rows = 4, ...rest }, ref) => (
	<textarea
		ref={ref}
		rows={rows}
		className={cx(fieldBase, 'gemml-py-2.5 gemml-px-3 gemml-leading-relaxed', className)}
		{...rest}
	/>
));
Textarea.displayName = 'Textarea';

/** Selects are react-select everywhere; see ./Select. */
export { Select } from './Select';

export const Checkbox = React.forwardRef(({ label, className = '', ...rest }, ref) => (
	<label className="gemml-inline-flex gemml-items-center gemml-gap-2 gemml-cursor-pointer gemml-select-none gemml-text-sm gemml-text-ink gemml-font-sans">
		<input
			ref={ref}
			type="checkbox"
			className={cx(
				'gemml-w-4 gemml-h-4 gemml-rounded gemml-border gemml-border-line gemml-text-primary gemml-cursor-pointer',
				'focus:gemml-outline-none focus:gemml-ring-0 focus:gemml-border-primary',
				className,
			)}
			{...rest}
		/>
		{label && <span>{label}</span>}
	</label>
));
Checkbox.displayName = 'Checkbox';

/** Field label. */
export const Label = ({ children, required = false, htmlFor, className = '' }) => (
	<label htmlFor={htmlFor} className={cx('gemml-block gemml-text-sm gemml-font-medium gemml-text-ink gemml-mb-1.5 gemml-font-sans', className)}>
		{children}
		{required && <span className="gemml-text-danger gemml-ml-0.5">*</span>}
	</label>
);

/** Field — label + control + optional helper/error text. */
export const Field = ({ label, required, error, helper, htmlFor, children, className = '' }) => (
	<div className={cx('gemml-font-sans', className)}>
		{label && <Label htmlFor={htmlFor} required={required}>{label}</Label>}
		{children}
		{error
			? <p className="gemml-m-0 gemml-mt-1 gemml-text-xs gemml-text-danger">{error}</p>
			: helper
				? <p className="gemml-m-0 gemml-mt-1 gemml-text-xs gemml-text-muted">{helper}</p>
				: null}
	</div>
);
