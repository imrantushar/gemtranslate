import clsx from 'clsx';

const TONE = {
	none: 'gemml-bg-body gemml-text-muted',
	draft: 'gemml-bg-warning-light gemml-text-warning',
	publish: 'gemml-bg-success-light gemml-text-success',
	translated: 'gemml-bg-success-light gemml-text-success',
	pending: 'gemml-bg-primary-light gemml-text-primary',
};

export default function StatusPill({ tone = 'none', children }) {
	return (
		<span className={clsx('gemml-inline-flex gemml-items-center gemml-rounded-full gemml-px-2 gemml-py-0.5 gemml-text-xs gemml-font-medium', TONE[tone] || TONE.none)}>
			{children}
		</span>
	);
}
