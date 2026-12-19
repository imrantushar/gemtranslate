import clsx from 'clsx';

export default function Logo({ className, small = false }) {
	return (
		<span className={clsx('gemml-flex gemml-items-center gemml-gap-2.5', className)}>
			<span
				className={clsx(
					'gemml-flex gemml-flex-shrink-0 gemml-items-center gemml-justify-center gemml-rounded-lg gemml-bg-primary gemml-text-white',
					small ? 'gemml-h-7 gemml-w-7' : 'gemml-h-9 gemml-w-9'
				)}
				aria-hidden="true"
			>
				<span className="dashicons dashicons-translation" style={{ width: small ? 16 : 20, height: small ? 16 : 20, fontSize: small ? 16 : 20 }} />
			</span>
			<span className={clsx('gemml-font-bold gemml-tracking-tight gemml-text-heading', small ? 'gemml-text-lg' : 'gemml-text-xl')}>
				GemMultilingual
			</span>
		</span>
	);
}
