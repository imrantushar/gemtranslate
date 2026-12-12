import { __ } from '@wordpress/i18n';

/** Display text for a stored status slug. Unknown slugs are shown as they are. */
export function statusLabel(status) {
	const labels = {
		publish: __('Published', 'gemtranslate'),
		draft: __('Draft', 'gemtranslate'),
		pending: __('Pending', 'gemtranslate'),
		private: __('Private', 'gemtranslate'),
		future: __('Scheduled', 'gemtranslate'),
		translated: __('Translated', 'gemtranslate'),
		stale: __('Outdated', 'gemtranslate'),
		default: __('Default', 'gemtranslate'),
		active: __('Active', 'gemtranslate'),
		inactive: __('Inactive', 'gemtranslate'),
	};
	return labels[status] || status;
}
