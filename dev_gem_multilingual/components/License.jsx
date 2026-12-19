import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { __, sprintf } from '@wordpress/i18n';

import Button from './Button';
import StatusPill from './StatusPill';
import Toast from './Toast';
import { Field, TextInput } from './Input';

/**
 * The StoreEngine SDK's payload for GemMultilingual Pro.
 *
 * The SDK localizes it onto the admin script when Pro registers its licensing
 * client (`SE_SDK_` + the slug, upper-cased). It is absent when Pro is not
 * active, which is how Settings knows whether to show the License tab.
 */
export const sdk = window.SE_SDK_GEMMULTILINGUAL_PRO || null;

const client = sdk?.rest_url
	? axios.create({ baseURL: sdk.rest_url, headers: { 'X-WP-Nonce': sdk.nonce || '' } })
	: null;

const get = async (path) => (await client.get(path)).data;
const post = async (path, body = {}) => (await client.post(path, body)).data;

/** -1, 0 or 1, comparing dotted version numbers part by part. */
function compareVersions(a, b) {
	const left = String(a).split(/[.-]/);
	const right = String(b).split(/[.-]/);
	for (let i = 0; i < Math.max(left.length, right.length); i++) {
		const x = parseInt(left[i], 10) || 0;
		const y = parseInt(right[i], 10) || 0;
		if (x !== y) return x < y ? -1 : 1;
	}
	return 0;
}

const errorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

function formatDate(value) {
	if (!value) return '';
	// The SDK sends either a unix timestamp or a MySQL datetime.
	const date = new Date(/^\d+$/.test(String(value)) ? Number(value) * 1000 : String(value).replace(' ', 'T'));
	return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

function Stat({ label, children }) {
	return (
		<div>
			<p className="gemml-m-0 gemml-text-xs gemml-font-medium gemml-uppercase gemml-text-muted">{label}</p>
			<div className="gemml-mt-1 gemml-text-sm gemml-text-ink">{children}</div>
		</div>
	);
}

/**
 * Licence and updates for GemMultilingual Pro. Talks to the SDK's own REST
 * routes; nothing here is stored by GemMultilingual.
 */
export default function License() {
	const [license, setLicense] = useState(sdk?.license || {});
	const [update, setUpdate] = useState(null);
	const [key, setKey] = useState('');
	const [busy, setBusy] = useState('');
	const [versions, setVersions] = useState(null);
	const [versionsError, setVersionsError] = useState('');
	const [toast, setToast] = useState(null);

	const active = 'active' === license?.status;
	const installed = update?.current_version || sdk?.package?.version || '0';

	const refresh = useCallback(async () => {
		if (!client) return;
		try {
			setLicense(await get('license/status'));
		} catch (e) {
			// Keep what the page loaded with.
		}
		try {
			setUpdate(await get('updates/status'));
		} catch (e) {
			setUpdate(null);
		}
	}, []);

	const loadVersions = useCallback(async () => {
		if (!client) return;
		setVersionsError('');
		try {
			const result = await get('updates/versions');
			setVersions(result?.versions || []);
		} catch (e) {
			setVersions([]);
			setVersionsError(errorMessage(e, __('Could not load the version history.', 'gem-multilingual')));
		}
	}, []);

	useEffect(() => {
		refresh();
		loadVersions();
	}, [refresh, loadVersions]);

	const run = async (name, task) => {
		setBusy(name);
		try {
			await task();
		} catch (e) {
			setToast({ tone: 'error', message: errorMessage(e, __('Something went wrong. Try again.', 'gem-multilingual')) });
		} finally {
			setBusy('');
		}
	};

	const activate = () =>
		run('activate', async () => {
			if (!key.trim()) {
				setToast({ tone: 'error', message: __('Enter your license key first.', 'gem-multilingual') });
				return;
			}
			const result = await post('license/activate', { license: key.trim() });
			setLicense(result?.license || result);
			setKey('');
			setToast({ tone: 'success', message: __('License activated.', 'gem-multilingual') });
			refresh();
		});

	const deactivate = () =>
		run('deactivate', async () => {
			const result = await post('license/deactivate');
			setLicense(result?.license || result);
			setToast({ tone: 'success', message: __('License deactivated.', 'gem-multilingual') });
		});

	const check = () =>
		run('check', async () => {
			const result = await post('updates/check-now');
			setUpdate(result);
			setToast({
				tone: 'success',
				message: result?.update_available
					? /* translators: %s: version number. */ sprintf(__('Version %s is available.', 'gem-multilingual'), result.latest_version)
					: __('You are up to date.', 'gem-multilingual'),
			});
		});

	const install = (version) =>
		run('install:' + version.version, async () => {
			const downgrade = compareVersions(version.version, installed) < 0;
			const message = version.breaking_changes
				? /* translators: %s: what changes. */ sprintf(__('This version has breaking changes: %s', 'gem-multilingual'), version.breaking_changes)
				: /* translators: %s: version number. */ sprintf(
						__('GemMultilingual Pro will be replaced with version %s. The page reloads when it is done.', 'gem-multilingual'),
						version.version
				  );
			// eslint-disable-next-line no-alert
			if (!window.confirm(message)) return;
			const result = await post('updates/install', { version: version.version });
			setToast({
				tone: 'success',
				message: /* translators: %s: version number. */ sprintf(__('Now on version %s. Reloading…', 'gem-multilingual'), result?.target_version || version.version),
			});
			setTimeout(() => window.location.reload(), 1500);
		});

	// Nothing to render if Pro isn't installed at all — the Settings tab is
	// already hidden in that case, but guard against a stale window global.
	if (!sdk) {
		return (
			<p className="gemml-m-0 gemml-py-4 gemml-text-sm gemml-text-muted">
				{__('Activate GemMultilingual Pro to manage its license here.', 'gem-multilingual')}
			</p>
		);
	}

	const expires = formatDate(license?.expires);
	const checked = formatDate(update?.last_checked_at);
	const latest = update?.latest_version;
	const updateAvailable = !!update?.update_available;

	// ----------------------------------------------------------------
	// Shared card primitives — the storeengine-pro license panel's
	// visual language: soft-shadow card, divider header, roomy body.
	// ----------------------------------------------------------------
	const cardClass =
		'gemml-mb-6 gemml-rounded-md gemml-border gemml-border-line gemml-bg-surface gemml-shadow-sm';
	const cardHeaderClass =
		'gemml-flex gemml-flex-wrap gemml-items-center gemml-justify-between gemml-gap-4 gemml-border-b gemml-border-divider gemml-bg-body gemml-px-6 gemml-py-4';
	const cardTitleClass = 'gemml-m-0 gemml-text-base gemml-font-semibold gemml-text-ink';
	const cardSubtitleClass = 'gemml-mb-0 gemml-mt-1 gemml-text-xs gemml-text-muted';
	const cardBodyClass = 'gemml-px-6 gemml-py-6';

	const VersionBlock = ({ label, value, highlight }) => (
		<div className="gemml-flex gemml-min-w-[96px] gemml-flex-col gemml-gap-1">
			<span className="gemml-text-[11px] gemml-font-medium gemml-uppercase gemml-tracking-wider gemml-text-muted">
				{label}
			</span>
			<span
				className={`gemml-font-mono gemml-text-2xl gemml-font-semibold gemml-tabular-nums ${
					highlight ? 'gemml-text-primary' : 'gemml-text-ink'
				}`}
			>
				{value || '—'}
			</span>
		</div>
	);

	return (
		<div className="gemml-py-4">
			{/* -------------------------------------------------- */}
			{/* Updates card — hero with Installed → Latest */}
			{/* -------------------------------------------------- */}
			<div className={cardClass}>
				<div className={cardHeaderClass}>
					<div>
						<h3 className={cardTitleClass}>{__('Updates', 'gem-multilingual')}</h3>
						<p className={cardSubtitleClass}>
							{__('Check for new releases of GemMultilingual Pro.', 'gem-multilingual')}
						</p>
					</div>
					<div className="gemml-flex gemml-items-center gemml-gap-4">
						{checked && (
							<span className="gemml-text-xs gemml-text-muted">
								{/* translators: %s: date string. */ sprintf(__('Last checked %s', 'gem-multilingual'), checked)}
							</span>
						)}
						<Button variant="secondary" onClick={check} loading={'check' === busy}>
							{__('Check for updates', 'gem-multilingual')}
						</Button>
					</div>
				</div>
				<div className={cardBodyClass}>
					<div className="gemml-flex gemml-flex-wrap gemml-items-end gemml-gap-7">
						<VersionBlock label={__('Installed', 'gem-multilingual')} value={installed} />
						{updateAvailable && (
							<span aria-hidden="true" className="gemml-text-3xl gemml-leading-none gemml-text-line">
								→
							</span>
						)}
						{updateAvailable && (
							<VersionBlock label={__('Latest', 'gem-multilingual')} value={latest} highlight />
						)}
						{!updateAvailable && latest && (
							<VersionBlock label={__('Latest', 'gem-multilingual')} value={latest} />
						)}
						{updateAvailable && (
							<div className="gemml-ml-auto">
								<StatusPill tone="draft">{__('Update available', 'gem-multilingual')}</StatusPill>
							</div>
						)}
					</div>
				</div>
			</div>

			{/* -------------------------------------------------- */}
			{/* License card */}
			{/* -------------------------------------------------- */}
			<div className={cardClass}>
				<div className={cardHeaderClass}>
					<div>
						<h3 className={cardTitleClass}>{__('License', 'gem-multilingual')}</h3>
						<p className={cardSubtitleClass}>
							{active
								? __('Your site is activated and receiving updates.', 'gem-multilingual')
								: __('Activate your license key to enable updates and support.', 'gem-multilingual')}
						</p>
					</div>
					<StatusPill tone={active ? 'publish' : 'none'}>
						{active ? __('Active', 'gem-multilingual') : __('Not activated', 'gem-multilingual')}
					</StatusPill>
				</div>
				<div className={cardBodyClass}>
					{active ? (
						<div className="gemml-flex gemml-flex-col gemml-gap-6">
							<div className="gemml-grid gemml-grid-cols-1 gemml-gap-x-10 gemml-gap-y-4 md:gemml-grid-cols-2 lg:gemml-grid-cols-4">
								<Stat label={__('Key', 'gem-multilingual')}>
									<span className="gemml-break-all gemml-font-mono gemml-text-xs">
										{license?.license || '—'}
									</span>
								</Stat>
								<Stat label={__('Sites', 'gem-multilingual')}>
									{license?.unlimited
										? __('Unlimited', 'gem-multilingual')
										: /* translators: 1: sites in use, 2: sites allowed. */ sprintf(
												__('%1$s of %2$s in use', 'gem-multilingual'),
												license?.activations ?? 0,
												license?.limit ?? 1
										  )}
								</Stat>
								<Stat label={__('Expires', 'gem-multilingual')}>{expires || __('Never', 'gem-multilingual')}</Stat>
								<Stat label={__('Automatic updates', 'gem-multilingual')}>
									{__('Enabled', 'gem-multilingual')}
								</Stat>
							</div>
							<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-4 gemml-border-t gemml-border-divider gemml-pt-5">
								<Button variant="danger" onClick={deactivate} loading={'deactivate' === busy}>
									{__('Deactivate on this site', 'gem-multilingual')}
								</Button>
								{sdk.store_dashboard_url && (
									<a
										className="gemml-text-sm"
										href={sdk.store_dashboard_url}
										target="_blank"
										rel="noreferrer"
									>
										{__('Manage license on store →', 'gem-multilingual')}
									</a>
								)}
							</div>
						</div>
					) : (
						<form
							className="gemml-flex gemml-flex-col gemml-gap-5"
							onSubmit={(e) => {
								e.preventDefault();
								activate();
							}}
						>
							<Field
								label={__('License key', 'gem-multilingual')}
								hint={__('Find it in your Kodezen store dashboard, under License keys.', 'gem-multilingual')}
							>
								<TextInput
									value={key}
									onChange={(e) => setKey(e.target.value)}
									placeholder={__('Enter your license key to activate', 'gem-multilingual')}
									autoComplete="off"
									spellCheck={false}
								/>
							</Field>
							<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-4">
								<Button type="submit" loading={'activate' === busy}>
									{__('Activate license', 'gem-multilingual')}
								</Button>
								{sdk.store_dashboard_url && (
									<a
										className="gemml-text-sm"
										href={sdk.store_dashboard_url}
										target="_blank"
										rel="noreferrer"
									>
										{__('Manage license', 'gem-multilingual')}
									</a>
								)}
							</div>
							{sdk.purchase_url && (
								<p className="gemml-mb-0 gemml-mt-2 gemml-text-sm gemml-text-muted">
									{__('Don’t have a license key?', 'gem-multilingual')}{' '}
									<a href={sdk.purchase_url} target="_blank" rel="noreferrer">
										{__('Purchase one here', 'gem-multilingual')}
									</a>
								</p>
							)}
						</form>
					)}
				</div>
			</div>

			{/* -------------------------------------------------- */}
			{/* Version history card */}
			{/* -------------------------------------------------- */}
			<div className={cardClass}>
				<div className={cardHeaderClass}>
					<div>
						<h3 className={cardTitleClass}>{__('Version history', 'gem-multilingual')}</h3>
						<p className={cardSubtitleClass}>
							{__('Install a release or roll back to an earlier one.', 'gem-multilingual')}
						</p>
					</div>
				</div>
				<div className={cardBodyClass}>
				{null === versions && <p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('Loading…', 'gem-multilingual')}</p>}
				{versionsError && <p className="gemml-m-0 gemml-text-sm gemml-text-muted">{versionsError}</p>}
				{versions && !versionsError && 0 === versions.length && (
					<p className="gemml-m-0 gemml-text-sm gemml-text-muted">{__('No other versions are available yet.', 'gem-multilingual')}</p>
				)}
				{versions && versions.length > 0 && (
					<table className="gemml-w-full gemml-border-collapse gemml-text-left gemml-text-sm">
						<thead>
							<tr className="gemml-border-b gemml-border-divider gemml-text-xs gemml-uppercase gemml-text-muted">
								<th className="gemml-py-2 gemml-font-medium">{__('Version', 'gem-multilingual')}</th>
								<th className="gemml-py-2 gemml-font-medium">{__('Status', 'gem-multilingual')}</th>
								<th className="gemml-py-2 gemml-font-medium">{__('Released', 'gem-multilingual')}</th>
								<th className="gemml-py-2" />
							</tr>
						</thead>
						<tbody>
							{versions.map((version) => {
								const downgrade = compareVersions(version.version, installed) < 0;
								return (
									<tr key={version.id || version.version} className="gemml-border-b gemml-border-divider">
										<td className="gemml-py-2 gemml-font-mono gemml-text-ink">
											{version.version} {version.is_current && <StatusPill tone="pending">{__('Current', 'gem-multilingual')}</StatusPill>}
										</td>
										<td className="gemml-py-2 gemml-text-muted">{version.status || '—'}</td>
										<td className="gemml-py-2 gemml-text-muted">{formatDate(version.deployed_at) || '—'}</td>
										<td className="gemml-py-2 gemml-text-right">
											{version.is_current ? (
												<span className="gemml-text-xs gemml-text-muted">{__('Installed', 'gem-multilingual')}</span>
											) : downgrade && !version.allow_rollback ? (
												<span className="gemml-text-xs gemml-text-muted">{__('Rollback blocked', 'gem-multilingual')}</span>
											) : (
												<Button
													size="xs"
													variant="secondary"
													onClick={() => install(version)}
													loading={'install:' + version.version === busy}
													disabled={busy.startsWith('install:')}
												>
													{downgrade ? __('Roll back', 'gem-multilingual') : __('Install', 'gem-multilingual')}
												</Button>
											)}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				)}
				</div>
			</div>

			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</div>
	);
}
