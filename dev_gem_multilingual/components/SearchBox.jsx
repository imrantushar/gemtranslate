import { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

import Icon from './Icon';

/**
 * Debounced search field with a leading icon and a clear button — the
 * GemCRM `Search` component. `onSearch(keyword)` fires after the user stops
 * typing (or immediately on Enter / clear).
 */
export default function SearchBox({ value = '', onSearch, placeholder, delay = 500, className = '' }) {
	const [text, setText] = useState(value);
	const timer = useRef(null);
	const last = useRef(value);

	// Follow external resets (e.g. switching post type clears the keyword).
	useEffect(() => {
		setText(value);
		last.current = value;
	}, [value]);

	useEffect(() => () => clearTimeout(timer.current), []);

	const fire = (keyword) => {
		clearTimeout(timer.current);
		if (keyword === last.current) return;
		last.current = keyword;
		onSearch(keyword);
	};

	const change = (e) => {
		const next = e.target.value;
		setText(next);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => fire(next), delay);
	};

	return (
		<div className={`gemml-relative gemml-inline-block gemml-w-full gemml-max-w-[300px] ${className}`}>
			<span className="gemml-pointer-events-none gemml-absolute gemml-left-3 gemml-top-1/2 gemml--translate-y-1/2 gemml-flex gemml-text-placeholder">
				<Icon name="search" size={16} />
			</span>
			<input
				type="search"
				value={text}
				onChange={change}
				onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), fire(text))}
				placeholder={placeholder || __('Search…', 'gem-multilingual')}
				aria-label={placeholder || __('Search', 'gem-multilingual')}
				className="gemml-h-[38px] gemml-w-full gemml-pl-10 gemml-pr-9"
			/>
			{text && (
				<button
					type="button"
					onClick={() => {
						setText('');
						fire('');
					}}
					aria-label={__('Clear search', 'gem-multilingual')}
					className="gemml-bare gemml-absolute gemml-right-1 gemml-top-1/2 gemml--translate-y-1/2 gemml-flex gemml-h-7 gemml-w-7 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-border-0 gemml-bg-transparent gemml-p-0 gemml-text-placeholder hover:gemml-text-danger"
				>
					<span aria-hidden="true">✕</span>
				</button>
			)}
		</div>
	);
}
