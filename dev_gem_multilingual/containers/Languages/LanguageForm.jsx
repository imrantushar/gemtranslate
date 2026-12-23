import { useState } from 'react';
import { __ } from '@wordpress/i18n';

import Button from '../../components/Button';
import { Field, TextInput, Checkbox } from '../../components/Input';

const PRESETS = [
	{ code: 'es', locale: 'es_ES', name: 'Spanish', label: __('Spanish', 'gem-multilingual'), native_name: 'Español' },
	{ code: 'fr', locale: 'fr_FR', name: 'French', label: __('French', 'gem-multilingual'), native_name: 'Français' },
	{ code: 'de', locale: 'de_DE', name: 'German', label: __('German', 'gem-multilingual'), native_name: 'Deutsch' },
	{ code: 'it', locale: 'it_IT', name: 'Italian', label: __('Italian', 'gem-multilingual'), native_name: 'Italiano' },
	{ code: 'pt-br', locale: 'pt_BR', name: 'Portuguese (Brazil)', label: __('Portuguese (Brazil)', 'gem-multilingual'), native_name: 'Português' },
	{ code: 'ja', locale: 'ja', name: 'Japanese', label: __('Japanese', 'gem-multilingual'), native_name: '日本語' },
	{ code: 'zh-cn', locale: 'zh_CN', name: 'Chinese (Simplified)', label: __('Chinese (Simplified)', 'gem-multilingual'), native_name: '简体中文' },
	{ code: 'ar', locale: 'ar', name: 'Arabic', label: __('Arabic', 'gem-multilingual'), native_name: 'العربية', label: __('العربية', 'gem-multilingual'), is_rtl: true },
	{ code: 'hi', locale: 'hi_IN', name: 'Hindi', label: __('Hindi', 'gem-multilingual'), native_name: 'हिन्दी' },
	{ code: 'bn', locale: 'bn_BD', name: 'Bengali', label: __('Bengali', 'gem-multilingual'), native_name: 'বাংলা' },
];

export default function LanguageForm({ initial, onSubmit, onCancel, busy }) {
	const [values, setValues] = useState(() => ({
		code: initial?.code || '',
		locale: initial?.locale || '',
		name: initial?.name || '',
		native_name: initial?.native_name || '',
		flag: initial?.flag || '',
		is_rtl: !!initial?.is_rtl,
		active: initial?.active ?? true,
		position: initial?.position ?? 10,
		country_codes: Array.isArray(initial?.country_codes) ? initial.country_codes : [],
	}));
	const [countryDraft, setCountryDraft] = useState('');

	const set = (key) => (e) =>
		setValues((v) => ({ ...v, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

	const applyPreset = (preset) => {
		setValues((v) => ({
			...v,
			code: preset.code,
			locale: preset.locale,
			name: preset.name,
			native_name: preset.native_name,
			flag: preset.code,
			is_rtl: !!preset.is_rtl,
		}));
	};

	const addCountry = () => {
		const next = countryDraft.trim().toUpperCase();
		if (!/^[A-Z]{2}$/.test(next)) return;
		setValues((v) =>
			v.country_codes.includes(next) ? v : { ...v, country_codes: [...v.country_codes, next] }
		);
		setCountryDraft('');
	};

	const removeCountry = (code) =>
		setValues((v) => ({ ...v, country_codes: v.country_codes.filter((c) => c !== code) }));

	const submit = (e) => {
		e.preventDefault();
		onSubmit(values);
	};

	return (
		<form onSubmit={submit} className="gemml-flex gemml-flex-col gemml-gap-4">
			{!initial && (
				<div>
					<div className="gemml-mb-2 gemml-text-xs gemml-font-medium gemml-text-label">
						{__('Pick a preset (optional)', 'gem-multilingual')}
					</div>
					<div className="gemml-flex gemml-flex-wrap gemml-gap-2">
						{PRESETS.map((p) => (
							<Button
								key={p.code}
								size="sm"
								variant="secondary"
								onClick={() => applyPreset(p)}
								className="gemml-rounded-full"
							>
								{p.label}
							</Button>
						))}
					</div>
				</div>
			)}

			<div className="gemml-grid gemml-grid-cols-2 gemml-gap-4">
				<Field label={__('Code', 'gem-multilingual')} hint={__('e.g. en, es, pt-br', 'gem-multilingual')}>
					<TextInput value={values.code} onChange={set('code')} required disabled={!!initial} />
				</Field>
				<Field label={__('Locale', 'gem-multilingual')} hint={__('WP locale: en_US, es_ES, pt_BR', 'gem-multilingual')}>
					<TextInput value={values.locale} onChange={set('locale')} required />
				</Field>
				<Field label={__('Name (English)', 'gem-multilingual')}>
					<TextInput value={values.name} onChange={set('name')} required />
				</Field>
				<Field label={__('Native name', 'gem-multilingual')}>
					<TextInput value={values.native_name} onChange={set('native_name')} />
				</Field>
				<Field label={__('Flag code', 'gem-multilingual')} hint={__('Country code, e.g. ES, FR', 'gem-multilingual')}>
					<TextInput value={values.flag} onChange={set('flag')} />
				</Field>
				<Field label={__('Position', 'gem-multilingual')} hint={__('Sort order in the switcher', 'gem-multilingual')}>
					<TextInput type="number" value={values.position} onChange={set('position')} />
				</Field>
			</div>

			<div className="gemml-flex gemml-flex-col gemml-gap-2">
				<Checkbox label={__('Right-to-left script', 'gem-multilingual')} checked={values.is_rtl} onChange={set('is_rtl')} />
				<Checkbox label={__('Active (shown in switcher)', 'gem-multilingual')} checked={values.active} onChange={set('active')} />
			</div>

			<Field
				label={__('Countries where this is the default language', 'gem-multilingual')}
				hint={__('ISO 3166-1 alpha-2 codes (e.g. MX, ES, AR). Used for country-based auto-redirect.', 'gem-multilingual')}
			>
				<div className="gemml-flex gemml-flex-wrap gemml-items-center gemml-gap-2">
					{values.country_codes.map((c) => (
						<span
							key={c}
							className="gemml-inline-flex gemml-items-center gemml-gap-1 gemml-rounded-full gemml-bg-body gemml-px-2 gemml-py-0.5 gemml-text-xs gemml-text-label"
						>
							{c}
							<button
								type="button"
								onClick={() => removeCountry(c)}
								className="gemml-bare gemml-text-muted hover:gemml-text-red-600"
								aria-label={__('Remove', 'gem-multilingual')}
							>
								×
							</button>
						</span>
					))}
					<TextInput
						value={countryDraft}
						maxLength={2}
						placeholder={__('e.g. MX', 'gem-multilingual')}
						onChange={(e) => setCountryDraft(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								addCountry();
							}
						}}
						style={{ width: '6rem' }}
					/>
					<Button type="button" variant="ghost" size="sm" onClick={addCountry}>
						{__('Add', 'gem-multilingual')}
					</Button>
				</div>
			</Field>

			<div className="gemml-flex gemml-justify-end gemml-gap-2">
				<Button variant="ghost" type="button" onClick={onCancel}>{__('Cancel', 'gem-multilingual')}</Button>
				<Button type="submit" loading={busy}>
					{initial ? __('Save changes', 'gem-multilingual') : __('Add language', 'gem-multilingual')}
				</Button>
			</div>
		</form>
	);
}
