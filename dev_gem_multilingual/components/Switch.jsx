import clsx from 'clsx';

/**
 * Toggle switch — GemCRM's ui/Switch look: 36×20 pill track (primary when on),
 * white thumb. A real checkbox sits underneath for keyboard/screen-reader use.
 */
export default function Switch({ checked, onChange, disabled = false, label, className }) {
	return (
		<label
			className={clsx(
				'gemml-relative gemml-inline-flex gemml-flex-shrink-0 gemml-select-none gemml-items-center',
				disabled ? 'gemml-cursor-not-allowed gemml-opacity-60' : 'gemml-cursor-pointer',
				className
			)}
		>
			<input
				type="checkbox"
				role="switch"
				className="gemml-peer gemml-sr-only"
				checked={!!checked}
				disabled={disabled}
				aria-label={typeof label === 'string' ? label : undefined}
				onChange={(e) => onChange?.(e.target.checked)}
			/>
			<span
				aria-hidden="true"
				className={clsx(
					'gemml-relative gemml-inline-flex gemml-h-5 gemml-w-9 gemml-items-center gemml-rounded-full gemml-transition-colors peer-focus-visible:gemml-ring-2 peer-focus-visible:gemml-ring-primary peer-focus-visible:gemml-ring-offset-2',
					checked ? 'gemml-bg-primary' : 'gemml-bg-line'
				)}
			>
				<span
					className={clsx(
						'gemml-inline-block gemml-h-4 gemml-w-4 gemml-transform gemml-rounded-full gemml-bg-white gemml-shadow gemml-transition-transform',
						checked ? 'gemml-translate-x-[18px]' : 'gemml-translate-x-0.5'
					)}
				/>
			</span>
		</label>
	);
}

/** Settings row: bold title + description on the left, switch on the right. */
export function SettingRow({ label, description, checked, onChange, disabled, badge }) {
	return (
		<label
			className={clsx(
				'gemml-flex gemml-items-start gemml-justify-between gemml-gap-6 gemml-py-3',
				disabled ? 'gemml-cursor-not-allowed gemml-opacity-60' : 'gemml-cursor-pointer'
			)}
		>
			<span className="gemml-min-w-0">
				<span className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-sm gemml-font-semibold gemml-text-ink">
					{label}
					{badge}
				</span>
				{description && (
					<span className="gemml-mt-1 gemml-block gemml-text-sm gemml-text-description">{description}</span>
				)}
			</span>
			<Switch checked={checked} onChange={onChange} disabled={disabled} label={typeof label === 'string' ? label : undefined} />
		</label>
	);
}
