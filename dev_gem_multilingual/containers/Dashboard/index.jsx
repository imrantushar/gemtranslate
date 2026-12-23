import { Link } from 'react-router-dom';
import { __, sprintf } from '@wordpress/i18n';

import PageHeader from '../../components/PageHeader';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Icon from '../../components/Icon';
import { PageSkeleton } from '../../components/Skeleton';
import { useStats } from '../../hooks/useSettings';
import { useLanguages } from '../../hooks/useLanguages';

function Stat({ icon, label, value, total, hint, progress }) {
	return (
		<div className="gemml-flex gemml-flex-col gemml-gap-3 gemml-rounded-lg gemml-border gemml-border-edge gemml-bg-surface gemml-p-5 gemml-shadow-gemml">
			<div className="gemml-flex gemml-items-start gemml-justify-between gemml-gap-2">
				<div className="gemml-text-sm gemml-text-muted">{label}</div>
				<span className="gemml-flex gemml-h-9 gemml-w-9 gemml-flex-shrink-0 gemml-items-center gemml-justify-center gemml-rounded-lg gemml-bg-primary-light gemml-text-primary">
					<Icon name={icon} />
				</span>
			</div>
			<div className="gemml-text-3xl gemml-font-semibold gemml-leading-none gemml-text-ink">
				{value}
				{total !== undefined && <span className="gemml-font-normal gemml-text-muted"> / {total}</span>}
			</div>
			{typeof progress === 'number' ? (
				<div className="gemml-flex gemml-items-center gemml-gap-3">
					<div className="gemml-h-1.5 gemml-flex-1 gemml-overflow-hidden gemml-rounded-full gemml-bg-line">
						<div
							className="gemml-h-full gemml-rounded-full gemml-bg-primary"
							style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
						/>
					</div>
					<span className="gemml-text-xs gemml-text-muted">{progress}%</span>
				</div>
			) : (
				hint && <div className="gemml-text-xs gemml-text-muted">{hint}</div>
			)}
		</div>
	);
}

function CodeChip({ code }) {
	return (
		<span className="gemml-flex gemml-h-7 gemml-w-7 gemml-flex-shrink-0 gemml-items-center gemml-justify-center gemml-rounded gemml-bg-line gemml-text-2xs gemml-font-semibold gemml-uppercase gemml-text-label">
			{code}
		</span>
	);
}

function Row({ code, name, children }) {
	return (
		<li className="gemml-m-0 gemml-flex gemml-items-center gemml-justify-between gemml-px-5 gemml-py-3">
			<span className="gemml-flex gemml-items-center gemml-gap-3 gemml-text-sm gemml-font-medium gemml-text-ink">
				<CodeChip code={code} />
				{name}
			</span>
			{children}
		</li>
	);
}

function StatusBadge({ status }) {
	if (status === 'default') {
		return (
			<span className="gemml-rounded-full gemml-bg-primary-light gemml-px-2 gemml-py-0.5 gemml-text-xs gemml-font-medium gemml-text-primary">
				{__('Default', 'gem-multilingual')}
			</span>
		);
	}
	if (status === 'active') {
		return (
			<span className="gemml-flex gemml-items-center gemml-gap-1.5 gemml-rounded-full gemml-bg-success-light gemml-px-2 gemml-py-0.5 gemml-text-xs gemml-font-medium gemml-text-success">
				<span className="gemml-h-1.5 gemml-w-1.5 gemml-rounded-full gemml-bg-success" />
				{__('Active', 'gem-multilingual')}
			</span>
		);
	}
	return <span className="gemml-text-xs gemml-text-muted">{__('Inactive', 'gem-multilingual')}</span>;
}

export default function Dashboard() {
	const stats = useStats();
	const languages = useLanguages();

	if (stats.isLoading || languages.isLoading) {
		return <PageSkeleton stats={4} />;
	}

	const data = stats.data || {};
	const langs = languages.data || [];
	const activeNonDefault = langs.filter((l) => !l.is_default && l.active).length;
	const stringsTotal = data.strings_total ?? 0;
	const stringsTranslated = data.strings_translated ?? 0;
	const stringsPct = stringsTotal > 0 ? Math.round((stringsTranslated / stringsTotal) * 100) : 0;
	const coverageLangCount = data.per_language ? Object.keys(data.per_language).length : 0;

	return (
		<>
			<PageHeader
				title={__('Dashboard', 'gem-multilingual')}
				description={__('Quick overview of your multilingual setup.', 'gem-multilingual')}
				actions={
					<Link to="/languages" className="gemml-no-underline">
						<Button variant="primary">
							<Icon name="globe" size={14} />
							{__('Manage languages', 'gem-multilingual')}
						</Button>
					</Link>
				}
			/>

			<div className="gemml-grid gemml-gap-4 gemml-grid-cols-2 md:gemml-grid-cols-3">
				<Stat
					icon="globe"
					label={__('Active languages', 'gem-multilingual')}
					value={data.languages_active ?? 0}
					hint={sprintf(
						/* translators: %d: number of non-default active languages. */
						__('1 default · %d additional', 'gem-multilingual'),
						activeNonDefault
					)}
				/>
				<Stat
					icon="file"
					label={__('Translated posts', 'gem-multilingual')}
					value={data.post_translations ?? 0}
					hint={sprintf(
						/* translators: %d: number of languages. */
						__('in %d language(s)', 'gem-multilingual'),
						coverageLangCount
					)}
				/>
				<Stat
					icon="type"
					label={__('Translated strings', 'gem-multilingual')}
					value={stringsTranslated}
					total={stringsTotal}
					progress={stringsPct}
				/>
			</div>

			<div className="gemml-mt-4 gemml-grid gemml-gap-4 md:gemml-grid-cols-2">
				<Card
					padded={false}
					title={__('Languages', 'gem-multilingual')}
					action={
						<Link to="/languages" className="gemml-text-xs gemml-font-medium gemml-text-primary gemml-no-underline">
							{__('Manage', 'gem-multilingual')}
						</Link>
					}
				>
					{langs.length === 0 ? (
						<p className="gemml-m-0 gemml-p-5 gemml-text-sm gemml-text-muted">
							{__('No languages yet. Add one to get started.', 'gem-multilingual')}
						</p>
					) : (
						<ul className="gemml-m-0 gemml-flex gemml-flex-col gemml-p-0 gemml-list-none">
							{langs.map((lang) => (
								<Row key={lang.code} code={lang.code} name={lang.name}>
									<StatusBadge status={lang.is_default ? 'default' : lang.active ? 'active' : 'inactive'} />
								</Row>
							))}
							</ul>
					)}
				</Card>

				<Card
					padded={false}
					title={__('Per-language post coverage', 'gem-multilingual')}
					action={
						<Link to="/posts" className="gemml-text-xs gemml-font-medium gemml-text-primary gemml-no-underline">
							{__('View posts', 'gem-multilingual')}
						</Link>
					}
				>
					{!data.per_language || Object.keys(data.per_language).length === 0 ? (
						<p className="gemml-m-0 gemml-p-5 gemml-text-sm gemml-text-muted">
							{__('Add a non-default language and translate posts to see coverage.', 'gem-multilingual')}
						</p>
					) : (
						<ul className="gemml-m-0 gemml-flex gemml-flex-col gemml-p-0 gemml-list-none">
							{Object.entries(data.per_language).map(([code, info]) => (
								<Row key={code} code={code} name={info.language?.name || code}>
									<span className="gemml-text-xs gemml-text-muted">
										{`${info.translated_posts} ${info.translated_posts === 1 ? __('post', 'gem-multilingual') : __('posts', 'gem-multilingual')}`}
									</span>
								</Row>
							))}
							</ul>
					)}
				</Card>
			</div>
		</>
	);
}
