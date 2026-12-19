import { registerPlugin } from '@wordpress/plugins';
import { PluginSidebar, PluginSidebarMoreMenuItem } from '@wordpress/edit-post';
import { useSelect } from '@wordpress/data';
import { __, sprintf } from '@wordpress/i18n';
import { Button, PanelBody, Spinner } from '@wordpress/components';
import { useCallback, useEffect, useState } from '@wordpress/element';

import './editor.css';

const config = window.gemml || {};

async function api(path, init = {}) {
	const url = config.root + path.replace(/^\//, '');
	const res = await fetch(url, {
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json',
			'X-WP-Nonce': config.nonce || '',
			...(init.headers || {}),
		},
		...init,
	});
	const body = await res.json().catch(() => null);
	if (!res.ok) {
		throw new Error(body?.message || res.statusText);
	}
	return body?.data ?? body;
}

function GemMultilingualSidebar() {
	const postId = useSelect((s) => s('core/editor').getCurrentPostId(), []);
	const [languages, setLanguages] = useState([]);
	const [statuses, setStatuses] = useState({});
	const [error, setError] = useState(null);

	const refresh = useCallback(async () => {
		if (!postId) return;
		try {
			const langs = await api('languages?active=true');
			setLanguages(langs);
			const translations = await api(`posts/${postId}/translations`);
			const map = {};
			(translations?.translations || []).forEach((t) => {
				map[t.language.code] = t.translation?.status || null;
			});
			setStatuses(map);
		} catch (err) {
			setError(err.message);
		}
	}, [postId]);

	useEffect(() => { refresh(); }, [refresh]);

	const nonDefault = languages.filter((l) => !l.is_default);

	return (
		<PluginSidebar name="gem-multilingual-sidebar" title={__('GemMultilingual', 'gem-multilingual')} icon="translation">
			<PanelBody title={__('Translation status', 'gem-multilingual')} initialOpen={true}>
				{error && <p style={{ color: '#dc2626' }}>{error}</p>}
				<p style={{ marginTop: 0 }}>
					<Button
						variant="primary"
						href={`${config.adminUrl}admin.php?page=gem-multilingual#/posts/${postId}`}
						target="_blank"
					>
						{__('Translate block by block', 'gem-multilingual')}
					</Button>
				</p>
				{languages.length === 0 ? (
					<p>
						<Spinner /> {__('Loading languages…', 'gem-multilingual')}
					</p>
				) : nonDefault.length === 0 ? (
					<p>{__('Add a non-default language in GemMultilingual to start translating.', 'gem-multilingual')}</p>
				) : (
					<table style={{ width: '100%', fontSize: 12 }}>
						<tbody>
							{nonDefault.map((l) => {
								const status = statuses[l.code];
								return (
									<tr key={l.code}>
										<td style={{ paddingBottom: 6 }}>
											<strong>{l.name}</strong>
											<div style={{ color: '#6b7280' }}>{l.code}</div>
										</td>
										<td style={{ paddingBottom: 6 }}>
											<span style={{ padding: '2px 6px', borderRadius: 999, background: status ? '#dcfce7' : '#f3f4f6', color: status ? '#166534' : '#6b7280' }}>
												{status || __('—', 'gem-multilingual')}
											</span>
										</td>
										<td style={{ paddingBottom: 6, textAlign: 'right' }}>
											<div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
												<Button
													size="small"
													href={`${config.adminUrl}admin.php?page=gem-multilingual#/posts/${postId}`}
													target="_blank"
												>
													{__('Edit', 'gem-multilingual')}
												</Button>
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				)}
				<p style={{ marginTop: 12 }}>
					<Button variant="link" onClick={refresh}>
						{__('Refresh', 'gem-multilingual')}
					</Button>
				</p>
			</PanelBody>
		</PluginSidebar>
	);
}

function GemMultilingualMoreItem() {
	return (
		<PluginSidebarMoreMenuItem target="gem-multilingual-sidebar" icon="translation">
			{__('GemMultilingual', 'gem-multilingual')}
		</PluginSidebarMoreMenuItem>
	);
}

registerPlugin('gem-multilingual-editor', {
	render: () => (
		<>
			<GemMultilingualMoreItem />
			<GemMultilingualSidebar />
		</>
	),
});
