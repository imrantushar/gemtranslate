import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';

import Icon from './Icon';
import { ProBadge } from './ProGate';
import { NAV, MORE_PATHS, navMatches, useSubmenus } from './nav';
import { useAssignmentCounts } from '../hooks/useAssignments';
import { hasFeature } from '../hooks/useFeatures';

const ITEM =
	'gemml-bare gemml-flex gemml-items-center gemml-gap-2 gemml-whitespace-nowrap gemml-rounded-md gemml-border gemml-border-solid gemml-px-3 gemml-py-2 gemml-text-sm gemml-font-medium gemml-no-underline gemml-transition-colors';
// Visible header items by viewport width (min-width -> count); the rest go under "More".
const BREAKPOINTS = [[1920, 7], [1680, 6], [1440, 5], [0, 4]];
const countFor = (w) => BREAKPOINTS.find(([min]) => w >= min)[1];
const ON = 'gemml-border-primary gemml-bg-primary-light gemml-text-primary';
const OFF = 'gemml-border-transparent gemml-bg-transparent gemml-text-label hover:gemml-bg-surface';

function isActivePath(pathname, to) {
	return pathname === to || pathname.startsWith(`${to}/`);
}

/** Dropdown panel anchored under its trigger. */
function Panel({ children, align = 'left' }) {
	return (
		<div
			role="menu"
			className={clsx(
				'gemml-absolute gemml-top-full gemml-mt-2 gemml-min-w-[200px] gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-1.5',
				align === 'right' ? 'gemml-right-0' : 'gemml-left-0'
			)}
			style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200 }}
		>
			{children}
		</div>
	);
}

function MenuLink({ to, active, children }) {
	return (
		<Link
			to={to}
			role="menuitem"
			aria-current={active ? 'page' : undefined}
			className={clsx(
				'gemml-flex gemml-items-center gemml-justify-between gemml-gap-3 gemml-rounded gemml-px-3 gemml-py-2 gemml-text-sm gemml-no-underline',
				active ? 'gemml-bg-navactive gemml-font-medium gemml-text-primary' : 'gemml-text-label hover:gemml-bg-body'
			)}
		>
			{children}
		</Link>
	);
}

export default function HeaderNav() {
	const { pathname, search } = useLocation();
	const submenus = useSubmenus();
	const assignmentCounts = useAssignmentCounts();
	const openAssignments = assignmentCounts.data?.open ?? 0;
	const [openKey, setOpenKey] = useState(null);
	const wrap = useRef(null);

	// Close any open dropdown on navigation, outside click and Escape.
	useEffect(() => setOpenKey(null), [pathname, search]);
	useEffect(() => {
		const onDown = (e) => wrap.current && !wrap.current.contains(e.target) && setOpenKey(null);
		const onKey = (e) => e.key === 'Escape' && setOpenKey(null);
		document.addEventListener('mousedown', onDown);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('mousedown', onDown);
			document.removeEventListener('keydown', onKey);
		};
	}, []);

	const allPrimary = NAV.filter((i) => !MORE_PATHS.includes(i.to));
	const baseMore = NAV.filter((i) => MORE_PATHS.includes(i.to));

	const [visible, setVisible] = useState(() => countFor(window.innerWidth));
	useEffect(() => {
		const onResize = () => setVisible(countFor(window.innerWidth));
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	}, []);

	const primary = allPrimary.slice(0, visible);
	const more = [...allPrimary.slice(visible), ...baseMore];
	const params = new URLSearchParams(search);

	const childActive = (child) => {
		const base = child.to.split('?')[0];
		if (!isActivePath(pathname, base)) return false;
		if (!child.param) return true;
		const cur = params.get(child.param);
		return cur ? cur === child.key : !!child.isDefault;
	};

	const Badge = ({ item }) =>
		item.badge === 'assignments' && openAssignments > 0 ? (
			<span className="gemml-rounded-full gemml-bg-primary-light gemml-px-2 gemml-py-0.5 gemml-text-11 gemml-font-medium gemml-text-primary">
				{openAssignments}
			</span>
		) : null;

	const renderItem = (item) => {
		const kids = item.children ? submenus[item.children] : null;
		const active = navMatches(item, pathname);

		if (!kids) {
			return (
				<NavLink key={item.to} to={item.to} className={clsx(ITEM, active ? ON : OFF)}>
					<Icon name={item.icon} size={16} />
					{item.label()}
					<Badge item={item} />
					{item.pro && !hasFeature(item.pro) && <ProBadge />}
				</NavLink>
			);
		}

		const open = openKey === item.to;
		return (
			<div key={item.to} className="gemml-relative">
				<button
					type="button"
					aria-haspopup="menu"
					aria-expanded={open}
					onClick={() => setOpenKey(open ? null : item.to)}
					className={clsx(ITEM, 'gemml-cursor-pointer', active || open ? ON : OFF)}
				>
					<Icon name={item.icon} size={16} />
					{item.label()}
					<span className={clsx('gemml-flex gemml-transition-transform', open ? 'gemml--rotate-90' : 'gemml-rotate-90')}>
						<Icon name="chevron" size={12} />
					</span>
				</button>
				{open && (
					<Panel>
						{kids.map((child) => (
							<MenuLink key={child.key} to={child.to} active={childActive(child)}>
								{child.label}
								{child.pro && !hasFeature(child.pro) && <ProBadge />}
								{child.badge === 'assignments' && openAssignments > 0 && (
									<span className="gemml-rounded-full gemml-bg-primary-light gemml-px-2 gemml-py-0.5 gemml-text-11 gemml-font-medium gemml-text-primary">
										{openAssignments}
									</span>
								)}
							</MenuLink>
						))}
					</Panel>
				)}
			</div>
		);
	};

	const moreOpen = openKey === '__more';
	const moreActive = more.some((i) => navMatches(i, pathname));

	return (
		<nav
			ref={wrap}
			aria-label={__('GemMultilingual', 'gem-multilingual')}
			className="gemml-relative gemml-flex gemml-max-w-full gemml-items-center gemml-gap-1 gemml-rounded-lg gemml-bg-body gemml-p-1"
		>
			{primary.map(renderItem)}
			{more.length > 0 && (
				<div className="gemml-relative">
					<button
						type="button"
						aria-haspopup="menu"
						aria-expanded={moreOpen}
						onClick={() => setOpenKey(moreOpen ? null : '__more')}
						className={clsx(ITEM, 'gemml-cursor-pointer', moreActive || moreOpen ? ON : OFF)}
					>
						{__('More', 'gem-multilingual')}
						<span className={clsx('gemml-flex gemml-transition-transform', moreOpen ? 'gemml--rotate-90' : 'gemml-rotate-90')}>
							<Icon name="chevron" size={12} />
						</span>
					</button>
					{moreOpen && (
						<Panel align="right">
							{more.map((item) => {
									// Tools lists its pages (Import & Export, Migration) as
									// indented sub-items instead of one flat link.
									const kids = item.children === 'tools' ? submenus.tools : null;
									return (
										<div key={item.to}>
											{kids ? (
												<div className="gemml-flex gemml-items-center gemml-gap-2 gemml-px-3 gemml-pt-2 gemml-pb-1 gemml-text-11 gemml-font-medium gemml-uppercase gemml-text-muted">
													<Icon name={item.icon} size={14} />
													{item.label()}
												</div>
											) : (
												<MenuLink to={item.to} active={navMatches(item, pathname)}>
													<span className="gemml-flex gemml-items-center gemml-gap-2">
														<Icon name={item.icon} size={14} />
														{item.label()}
													</span>
													{item.pro && !hasFeature(item.pro) && <ProBadge />}
												</MenuLink>
											)}
											{kids?.map((child) => (
												<MenuLink key={child.key} to={child.to} active={pathname === child.to}>
													<span className="gemml-pl-6">{child.label}</span>
													{child.pro && !hasFeature(child.pro) && <ProBadge />}
												</MenuLink>
											))}
										</div>
									);
								})}
						</Panel>
					)}
				</div>
			)}
		</nav>
	);
}
