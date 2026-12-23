import { useLocation } from 'react-router-dom';
import { __ } from '@wordpress/i18n';

import Icon from './Icon';
import HeaderNav from './HeaderNav';
import { TOPBAR_ACTIONS_ID } from './TopbarActions';
import { getNav, navMatches } from './nav';
import { useThemeMode } from '../lib/theme';
import { canManage } from '../lib/currentUser';

export default function Topbar() {
	const { pathname } = useLocation();
	const { isDark, toggle: toggleTheme } = useThemeMode();
	const themeLabel = isDark ? __('Switch to light mode', 'gem-multilingual') : __('Switch to dark mode', 'gem-multilingual');
	const current = getNav().find((item) => navMatches(item, pathname));

	return (
		<header className="gemml-topbar gemml-flex gemml-h-[72px] gemml-flex-shrink-0 gemml-items-center gemml-justify-between gemml-gap-4 gemml-border-b gemml-border-edge gemml-bg-surface gemml-px-5">
			<div className="gemml-flex gemml-flex-shrink-0 gemml-items-center gemml-gap-3">
				<span className="gemml-flex gemml-h-[34px] gemml-w-[34px] gemml-flex-shrink-0 gemml-items-center gemml-justify-center gemml-rounded-lg gemml-bg-primary gemml-text-white" aria-hidden="true">
					<span className="dashicons dashicons-translation" style={{ width: 20, height: 20, fontSize: 20 }} />
				</span>

				{current && (
					<span className="gemml-flex gemml-items-center gemml-gap-2 gemml-text-muted">
						<Icon name="chevron" size={14} />
						<span className="gemml-text-sm gemml-font-semibold gemml-text-label">{current.label()}</span>
					</span>
				)}

			</div>

			{canManage && (
				<div className="gemml-flex gemml-min-w-0 gemml-flex-1 gemml-justify-center">
					<HeaderNav />
				</div>
			)}

			<div className="gemml-flex gemml-flex-shrink-0 gemml-items-center gemml-gap-3">
				{/* Pages portal their primary actions here (see <TopbarActions>). */}
				<div id={TOPBAR_ACTIONS_ID} className="gemml-flex gemml-items-center gemml-gap-2" />
				<button
					type="button"
					onClick={toggleTheme}
					title={themeLabel}
					aria-label={themeLabel}
					className="gemml-bare gemml-flex gemml-h-10 gemml-w-10 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded-md gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-p-0 gemml-text-description hover:gemml-text-primary"
				>
					<Icon name={isDark ? 'sun' : 'moon'} size={18} />
				</button>
			</div>
		</header>
	);
}
