import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import Topbar from './Topbar';
import { getNav, navMatches } from './nav';

/**
 * Mirror the current route onto the wp-admin sidebar's GemMultilingual submenu,
 * which links to `admin.php?page=gem-multilingual#/route` (see AdminMenu).
 *
 * Same pattern as GemCRM: nested entries (tagged `gemml-sub` in PHP) are moved
 * into a child <ul class="wp-submenu"> under their parent. The active parent
 * keeps that list expanded inline; other parents show it as a hover flyout.
 */
function nestAdminMenu(root) {
	if (root.dataset.gemmlNested) return;
	root.dataset.gemmlNested = '1';

	let parent = null;
	Array.from(root.children).forEach((li) => {
		if (li.classList.contains('gemml-sub')) {
			if (!parent) return;
			let ul = parent.querySelector(':scope > ul.gemml-submenu');
			if (!ul) {
				ul = document.createElement('ul');
				ul.className = 'wp-submenu gemml-submenu';
				parent.appendChild(ul);
				parent.classList.add('gemml-has-flyout');
				const chevron = document.createElement('span');
				chevron.className = 'gemml-chevron';
				chevron.setAttribute('aria-hidden', 'true');
				chevron.textContent = '›';
				parent.querySelector('a')?.appendChild(chevron);
			}
			ul.appendChild(li);
		} else if (!li.classList.contains('wp-submenu-head')) {
			parent = li;
		}
	});
}

function useSyncAdminMenu() {
	const { pathname, search } = useLocation();

	useEffect(() => {
		const root = document.querySelector('#toplevel_page_gem-multilingual .wp-submenu');
		if (!root) return;
		nestAdminMenu(root);

		const hashOf = (li) => {
			const href = li.querySelector('a')?.getAttribute('href') || '';
			return href.includes('#') ? href.split('#')[1] : '/dashboard';
		};
		const lis = Array.from(root.querySelectorAll('li')).filter((li) => li.querySelector('a'));

		// Prefer the exact child entry (e.g. /posts?type=page); otherwise the parent route.
		const full = pathname + search;
		const parentRoute = getNav().find((n) => navMatches(n, pathname))?.to;
		const target = lis.some((li) => hashOf(li) === full) ? full : parentRoute || '/dashboard';

		lis.forEach((li) => {
			const isChild = li.classList.contains('gemml-sub');
			const hit = hashOf(li) === target;
			// A parent is "current" (submenu expanded) when it or any child is the target.
			const open =
				!isChild && (hit || Array.from(li.querySelectorAll('li')).some((c) => hashOf(c) === target));
			li.classList.toggle('current', isChild ? hit : open);
		});
	}, [pathname, search]);
}

export default function Layout({ children }) {
	useSyncAdminMenu();

	return (
		<div className="gemml-app">
			<Topbar />
			<main className="gemml-min-w-0 gemml-flex-1 gemml-overflow-x-clip gemml-bg-body gemml-p-6">
				{children}
			</main>
		</div>
	);
}
