import clsx from 'clsx';

export function Field({ label, hint, error, children }) {
	return (
		<label className="gemml-block">
			{label && <span className="gemml-mb-1 gemml-block gemml-text-xs gemml-font-medium gemml-text-label">{label}</span>}
			{children}
			{hint && !error && <span className="gemml-mt-1 gemml-block gemml-text-xs gemml-text-muted">{hint}</span>}
			{error && <span className="gemml-mt-1 gemml-block gemml-text-xs gemml-text-danger">{error}</span>}
		</label>
	);
}

export function TextInput({ className, ...props }) {
	return <input type="text" className={clsx('gemml-w-full', className)} {...props} />;
}

export function TextArea({ className, rows = 4, ...props }) {
	return <textarea rows={rows} className={clsx('gemml-w-full gemml-font-mono gemml-text-sm', className)} {...props} />;
}

// One select everywhere: the react-select wrapper (native <select> can't be themed).
export { Select } from './ui/Select';

export function Checkbox({ label, ...props }) {
	return (
		<label className="gemml-inline-flex gemml-items-center gemml-gap-2 gemml-text-sm gemml-text-ink">
			<input type="checkbox" {...props} />
			{label}
		</label>
	);
}
