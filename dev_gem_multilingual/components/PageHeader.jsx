export default function PageHeader({ title, description, actions, leadingAction }) {
	return (
		<header className="gemml-mb-6 gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-3">
			<div className="gemml-flex gemml-flex-col gemml-gap-1">
				<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-3">
					<h1 className="gemml-m-0 gemml-text-xl gemml-font-semibold gemml-text-heading">{title}</h1>
					{leadingAction}
				</div>
				{description && (
					<p className="gemml-m-0 gemml-max-w-2xl gemml-text-sm gemml-text-description">{description}</p>
				)}
			</div>
			{actions && <div className="gemml-flex gemml-gap-2">{actions}</div>}
		</header>
	);
}
