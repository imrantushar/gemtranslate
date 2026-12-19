import { useEffect, useState } from 'react';
import clsx from 'clsx';

const TONE = {
	success: 'gemml-bg-success-light gemml-text-success gemml-border-success',
	error: 'gemml-bg-danger-light gemml-text-danger gemml-border-danger',
	info: 'gemml-bg-primary-light gemml-text-primary gemml-border-primary',
};

export default function Toast({ message, tone = 'info', onClear, duration = 4000 }) {
	const [visible, setVisible] = useState(Boolean(message));

	useEffect(() => {
		if (!message) return undefined;
		setVisible(true);
		const t = setTimeout(() => {
			setVisible(false);
			onClear && onClear();
		}, duration);
		return () => clearTimeout(t);
	}, [message, duration, onClear]);

	if (!visible || !message) return null;

	return (
		<div className={clsx('gemml-pointer-events-none gemml-fixed gemml-bottom-6 gemml-right-6 gemml-z-50 gemml-flex gemml-flex-col gemml-gap-2')}>
			<div className={clsx('gemml-pointer-events-auto gemml-flex gemml-items-center gemml-rounded gemml-border gemml-px-3 gemml-py-2 gemml-text-sm gemml-shadow-gemml', TONE[tone] || TONE.info)}>
				{message}
			</div>
		</div>
	);
}
