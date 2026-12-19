import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';

import Icon from './Icon';

const MENU_WIDTH = 200;
const GAP = 4;

/**
 * Row/action overflow menu, modelled on GemCRM's OptionMenu: a bordered icon
 * button that opens a short list of actions, each with an icon and a label.
 *
 * options: [{ label, icon, onClick, danger, disabled, hidden, hasBorder }]
 *   - `hasBorder` draws a divider after the item (e.g. before a destructive one).
 *   - Falsy entries and `hidden: true` entries are skipped, so call sites can
 *     write conditions inline: `cond && { ... }`.
 *
 * The menu is portaled into the admin root (Tailwind utilities are scoped to
 * it) and positioned from the trigger's rect, so table/card overflow can't clip
 * it. It closes on outside click, Escape, scroll and resize.
 */
export default function OptionMenu({ options = [], label, size = 'sm', align = 'right' }) {
	const [open, setOpen] = useState(false);
	const [pos, setPos] = useState({ top: 0, left: 0 });
	const trigger = useRef(null);
	const menu = useRef(null);

	const items = options.filter((o) => o && !o.hidden);

	const place = useCallback(() => {
		if (!trigger.current) return;
		const r = trigger.current.getBoundingClientRect();
		const height = menu.current?.offsetHeight || 0;
		let left = align === 'left' ? r.left : r.right - MENU_WIDTH;
		left = Math.max(8, Math.min(left, window.innerWidth - MENU_WIDTH - 8));
		let top = r.bottom + GAP;
		// Flip above the trigger when there is no room below.
		if (height && top + height > window.innerHeight - 8 && r.top - GAP - height > 8) {
			top = r.top - GAP - height;
		}
		setPos({ top, left });
	}, [align]);

	useLayoutEffect(() => {
		if (open) place();
	}, [open, place, items.length]);

	useEffect(() => {
		if (!open) return undefined;
		const onDown = (e) => {
			if (menu.current?.contains(e.target) || trigger.current?.contains(e.target)) return;
			setOpen(false);
		};
		const onKey = (e) => {
			if (e.key === 'Escape') {
				setOpen(false);
				trigger.current?.focus();
			}
		};
		const close = () => setOpen(false);
		document.addEventListener('mousedown', onDown);
		document.addEventListener('keydown', onKey);
		window.addEventListener('scroll', close, true);
		window.addEventListener('resize', close);
		return () => {
			document.removeEventListener('mousedown', onDown);
			document.removeEventListener('keydown', onKey);
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	}, [open]);

	if (items.length === 0) return null;

	const root = document.getElementById('gem-multilingual-admin-root') || document.body;
	const dim = size === 'md' ? 'gemml-h-10 gemml-w-10' : 'gemml-h-8 gemml-w-8';

	return (
		<>
			<button
				ref={trigger}
				type="button"
				aria-label={label || __('Open options', 'gem-multilingual')}
				aria-haspopup="menu"
				aria-expanded={open}
				onClick={() => setOpen((o) => !o)}
				className={clsx(
					'gemml-bare gemml-inline-flex gemml-flex-shrink-0 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded gemml-border gemml-border-solid gemml-border-line gemml-bg-transparent gemml-p-0 gemml-text-description hover:gemml-border-primary hover:gemml-text-primary',
					dim,
					open && 'gemml-border-primary gemml-text-primary'
				)}
			>
				<Icon name="more" size={18} />
			</button>
			{open &&
				createPortal(
					<div
						ref={menu}
						role="menu"
						style={{ position: 'fixed', top: pos.top, left: pos.left, width: MENU_WIDTH, zIndex: 100000 }}
						className="gemml-rounded gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-p-1.5 gemml-shadow-lg"
					>
						{items.map((item, i) => (
							<div key={i}>
								<button
									type="button"
									role="menuitem"
									disabled={item.disabled}
									onClick={() => {
										setOpen(false);
										item.onClick?.();
									}}
									className={clsx(
										'gemml-bare gemml-flex gemml-w-full gemml-cursor-pointer gemml-items-center gemml-gap-2.5 gemml-rounded gemml-border-0 gemml-bg-transparent gemml-px-3 gemml-py-2 gemml-text-left gemml-text-sm gemml-font-medium',
										item.danger
											? 'gemml-text-danger hover:gemml-bg-danger-light'
											: 'gemml-text-ink hover:gemml-bg-body',
										item.disabled && 'gemml-cursor-not-allowed gemml-opacity-50'
									)}
								>
									{item.icon && <Icon name={item.icon} size={16} />}
									{item.label}
								</button>
								{item.hasBorder && i < items.length - 1 && (
									<div className="gemml-my-1.5 gemml-h-px gemml-bg-line" />
								)}
							</div>
						))}
					</div>,
					root
				)}
		</>
	);
}
