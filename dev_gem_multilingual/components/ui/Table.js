import React from 'react';
import { cx } from './cx';
import { __ } from '@wordpress/i18n';
import { useThemeMode } from '../../lib/theme';

/**
 * Table — mirrors GemCRM's ui/Table.js: plain semantic table elements with
 * the GemCRM list-table look (grey header band, 1px row lines, bold dark
 * headers, 12px cell padding). Usage:
 *   <Table.Root><Table.Header><Table.Row><Table.ColumnHeader>…
 *   <Table.Body><Table.Row><Table.Cell>…
 */
const Root = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<table ref={ref} className={cx('gemml-w-full gemml-border-collapse gemml-text-sm gemml-font-sans gemml-text-ink', className)} {...rest}>
		{children}
	</table>
));
Root.displayName = 'Table.Root';

const Header = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<thead ref={ref} className={cx('[&_tr]:gemml-border-b-0', className)} {...rest}>{children}</thead>
));
Header.displayName = 'Table.Header';

const Body = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<tbody ref={ref} className={className} {...rest}>{children}</tbody>
));
Body.displayName = 'Table.Body';

const Row = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<tr ref={ref} className={cx('gemml-border-b gemml-border-line hover:gemml-bg-secondary', className)} {...rest}>{children}</tr>
));
Row.displayName = 'Table.Row';

const ColumnHeader = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<th ref={ref} className={cx('gemml-bg-body gemml-px-3 gemml-py-3.5 gemml-text-left gemml-text-sm gemml-font-semibold gemml-text-ink gemml-whitespace-nowrap first:gemml-rounded-l last:gemml-rounded-r', className)} {...rest}>
		{children}
	</th>
));
ColumnHeader.displayName = 'Table.ColumnHeader';

const Cell = React.forwardRef(({ className = '', children, ...rest }, ref) => (
	<td ref={ref} className={cx('gemml-px-3 gemml-py-3 gemml-align-middle', className)} {...rest}>{children}</td>
));
Cell.displayName = 'Table.Cell';

/** Horizontal scroll container, wraps Table.Root. */
const ScrollArea = ({ className = '', children, ...rest }) => (
	<div className={cx('gemml-w-full gemml-overflow-x-auto', className)} {...rest}>{children}</div>
);

/** GemCRM-style list footer: result count on the left, pager/actions on the right. */
const Footer = ({ children, className = '', ...rest }) => (
	<div className={cx('gemml-mt-3 gemml-flex gemml-items-center gemml-justify-between gemml-gap-4 gemml-text-sm', className)} {...rest}>
		{children}
	</div>
);

/**
 * Toolbar above the table, separated from it by a line like GemCRM's
 * sub-header. `variant="search"` is a lone search field: left-aligned, no
 * divider, tight spacing. `variant="tabs"` is for a StatusTabs row on the left (its
 * underline overlaps the line); either way, extra controls go on the right.
 */
const Toolbar = ({ as: Tag = 'div', variant, className = '', children, ...rest }) => (
	<Tag
		className={cx(
			'gemml-flex gemml-flex-wrap gemml-justify-between gemml-gap-3',
			variant === 'search'
				? 'gemml-mb-4 gemml-items-center'
				: 'gemml-mb-6 gemml-border-b gemml-border-line',
			variant === 'tabs' && 'gemml-items-center',
			!variant && 'gemml-items-end gemml-pb-4',
			className,
		)}
		{...rest}
	>
		{children}
	</Tag>
);

/**
 * Empty state shown in place of a table with no rows — the GemCRM
 * "No Data Available!!!" illustration, heading and a one-line hint (children).
 * Pass `columns` (header labels) to keep the table's header band above it, as GemCRM does.
 */
const Empty = ({ title, columns = [], children, className = '' }) => {
	const { isDark } = useThemeMode();
	const file = isDark ? 'dark-NoDataAvailable.svg' : 'NoDataAvailable.svg';
	const base = window.gemml?.pluginUrl || '';

	return (
		<div className={cx('gemml-text-center', className)}>
			{columns.length > 0 && (
				<table className="gemml-w-full gemml-border-collapse gemml-text-left gemml-text-sm">
					<thead>
						<tr>
							{columns.map((label, i) => (
								<th
									key={i}
									className="gemml-whitespace-nowrap gemml-bg-body gemml-px-3 gemml-py-3.5 gemml-text-left gemml-text-sm gemml-font-semibold gemml-text-ink first:gemml-rounded-l last:gemml-rounded-r"
								>
									{label}
								</th>
							))}
						</tr>
					</thead>
				</table>
			)}
			<img
				src={`${base}assets/images/${file}`}
				alt=""
				className="gemml-mx-auto gemml-h-auto gemml-max-w-full"
			/>
			<h3 className="gemml-m-0 gemml-pt-3 gemml-text-2xl gemml-font-medium gemml-leading-9 gemml-text-ink">
				{title || __('No Data Available!!!', 'gem-multilingual')}
			</h3>
			{children && (
				<p className="gemml-m-0 gemml-pt-1 gemml-text-sm gemml-text-ink">{children}</p>
			)}
		</div>
	);
};

export const Table = { Root, Header, Body, Row, ColumnHeader, Cell, ScrollArea, Footer, Toolbar, Empty };
