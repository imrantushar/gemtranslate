import { __ } from '@wordpress/i18n';

/** Display text for a stored status slug. Unknown slugs are shown as they are. */
export function statusLabel(status) {
	const labels = {
		publish: __('Published', 'gem-multilingual'),
		draft: __('Draft', 'gem-multilingual'),
		pending: __('Pending', 'gem-multilingual'),
		private: __('Private', 'gem-multilingual'),
		future: __('Scheduled', 'gem-multilingual'),
		translated: __('Translated', 'gem-multilingual'),
		stale: __('Outdated', 'gem-multilingual'),
		default: __('Default', 'gem-multilingual'),
		active: __('Active', 'gem-multilingual'),
		inactive: __('Inactive', 'gem-multilingual'),
	};
	return labels[status] || status;
}
