import { useNavigate } from 'react-router-dom';
import { __ } from '@wordpress/i18n';

import Button from '../../components/Button';
import Icon from '../../components/Icon';

const FEATURES = [
	{ icon: 'translation', label: () => __('Translate posts', 'gem-multilingual'), note: () => __('Pages, posts & more', 'gem-multilingual') },
	{ icon: 'superhero-alt', label: () => __('AI translation', 'gem-multilingual'), note: () => __('Bring your own key', 'gem-multilingual') },
	{ icon: 'menu', label: () => __('Menus & strings', 'gem-multilingual'), note: () => __('Theme & plugin labels', 'gem-multilingual') },
	{ icon: 'admin-site-alt3', label: () => __('Language switcher', 'gem-multilingual'), note: () => __('Widget, menu or block', 'gem-multilingual') },
];

export default function Congratulation({ languageCount }) {
	const navigate = useNavigate();

	return (
		<div className="gemml-flex gemml-min-h-full gemml-items-center gemml-justify-center gemml-px-6 gemml-py-16">
			<div className="gemml-w-full gemml-max-w-[560px] gemml-rounded-lg gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-p-8 gemml-text-center">
				<span className="gemml-mx-auto gemml-mb-4 gemml-flex gemml-h-16 gemml-w-16 gemml-items-center gemml-justify-center gemml-rounded-full gemml-bg-success-light gemml-text-success">
					<Icon name="check" size={30} />
				</span>

				<h2 className="gemml-m-0 gemml-text-[26px] gemml-font-extrabold gemml-tracking-tight gemml-text-heading">
					{__('Your site is ready to go global.', 'gem-multilingual')}
				</h2>
				<p className="gemml-mb-0 gemml-mt-2 gemml-text-sm gemml-text-description">
					{languageCount > 0
						? __('Your languages are set up. Pick a post to translate, or let AI do the first draft.', 'gem-multilingual')
						: __('GemMultilingual is set up. Add languages any time from the Languages screen.', 'gem-multilingual')}
				</p>

				<div className="gemml-mt-6 gemml-grid gemml-grid-cols-2 gemml-gap-2.5 gemml-text-left">
					{FEATURES.map((f) => (
						<div key={f.icon} className="gemml-flex gemml-items-start gemml-gap-3 gemml-rounded-md gemml-border gemml-border-solid gemml-border-line gemml-bg-body gemml-p-3">
							<span className="gemml-flex gemml-h-8 gemml-w-8 gemml-shrink-0 gemml-items-center gemml-justify-center gemml-rounded-md gemml-bg-primary-light gemml-text-primary">
								<span className={`dashicons dashicons-${f.icon}`} style={{ width: 16, height: 16, fontSize: 16 }} aria-hidden="true" />
							</span>
							<span>
								<span className="gemml-block gemml-text-[13px] gemml-font-semibold gemml-text-ink">{f.label()}</span>
								<span className="gemml-block gemml-text-[11.5px] gemml-text-description">{f.note()}</span>
							</span>
						</div>
					))}
				</div>

				<div className="gemml-mt-7 gemml-flex gemml-flex-wrap gemml-justify-center gemml-gap-3">
					<Button onClick={() => navigate('/posts')}>{__('Translate your first post', 'gem-multilingual')}</Button>
					<Button variant="secondary" onClick={() => navigate('/dashboard')}>{__('Go to dashboard', 'gem-multilingual')}</Button>
				</div>
			</div>
		</div>
	);
}
