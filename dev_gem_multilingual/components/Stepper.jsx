import clsx from 'clsx';

const CheckIcon = () => (
	<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<path d="M20 6 9 17l-5-5" />
	</svg>
);

/**
 * Wizard stepper — mirrors GemCRM's Stepper (campaign form): numbered
 * circles joined by short lines; the active and completed steps are primary,
 * completed ones show a check. Only steps up to the current one are clickable.
 */
export default function Stepper({ steps, currentStepIndex, onStepClick }) {
	return (
		<ol className="gemml-m-0 gemml-flex gemml-w-full gemml-list-none gemml-items-center gemml-justify-center gemml-p-0">
			{steps.map((step, index) => {
				const isActive = index === currentStepIndex;
				const isCompleted = index < currentStepIndex;
				const reachable = index <= currentStepIndex;

				return (
					<li key={step.key} className="gemml-m-0 gemml-flex gemml-items-center gemml-gap-2">
						<button
							type="button"
							disabled={!reachable}
							onClick={() => reachable && onStepClick?.(index)}
							aria-current={isActive ? 'step' : undefined}
							className={clsx(
								'gemml-bare gemml-flex gemml-items-center gemml-gap-2 gemml-border-0 gemml-bg-transparent gemml-p-0 gemml-select-none',
								reachable ? 'gemml-cursor-pointer' : 'gemml-cursor-default'
							)}
						>
							<span
								className={clsx(
									'gemml-flex gemml-h-[30px] gemml-w-[30px] gemml-items-center gemml-justify-center gemml-rounded-full gemml-border gemml-border-solid gemml-text-xs gemml-font-bold gemml-transition-all gemml-duration-300',
									isActive || isCompleted
										? 'gemml-border-primary gemml-bg-primary gemml-text-white'
										: 'gemml-border-line gemml-bg-body gemml-text-ink'
								)}
							>
								{isCompleted ? <CheckIcon /> : index + 1}
							</span>
							<span
								className={clsx(
									'gemml-text-sm gemml-font-medium gemml-transition-colors gemml-duration-300',
									isActive || isCompleted ? 'gemml-text-primary' : 'gemml-text-ink'
								)}
							>
								{step.label()}
							</span>
						</button>
						{index < steps.length - 1 && (
							<span
								aria-hidden="true"
								className={clsx(
									'gemml-mx-2 gemml-h-[3px] gemml-w-[30px] gemml-transition-colors gemml-duration-300',
									isCompleted ? 'gemml-bg-primary' : 'gemml-bg-line'
								)}
							/>
						)}
					</li>
				);
			})}
		</ol>
	);
}
