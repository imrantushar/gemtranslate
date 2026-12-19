import clsx from 'clsx';

export default function Card({ title, action, children, className, padded = true, table = false }) {
	return (
		<section className={clsx('gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-shadow-gemml', className)}>
			{(title || action) && (
				<header className="gemml-flex gemml-items-center gemml-justify-between gemml-border-b gemml-border-divider gemml-px-5 gemml-py-3">
					{title && <h2 className="gemml-section-title">{title}</h2>}
					{action}
				</header>
			)}
			<div className={clsx(padded && 'gemml-p-5', table && 'gemml-p-6')}>{children}</div>
		</section>
	);
}
