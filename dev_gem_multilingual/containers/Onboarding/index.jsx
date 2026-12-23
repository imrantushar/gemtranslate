import { useState } from 'react';
import clsx from 'clsx';
import { __ } from '@wordpress/i18n';
import { useNavigate } from 'react-router-dom';

import Button from '../../components/Button';
import Icon from '../../components/Icon';
import Toast from '../../components/Toast';
import { SettingRow } from '../../components/Switch';
import { PageSkeleton } from '../../components/Skeleton';
import { useLanguages, useCreateLanguage } from '../../hooks/useLanguages';
import { useSettings, useSaveSettings } from '../../hooks/useSettings';
import { formatErrorMessage } from '../../lib/format';
import Logo from './Logo';
import Welcome from './Welcome';
import Congratulation from './Congratulation';

const QUICK_LANGS = [
	{ code: 'es', locale: 'es_ES', name: 'Spanish', label: __('Spanish', 'gem-multilingual'), native_name: 'Español' },
	{ code: 'fr', locale: 'fr_FR', name: 'French', label: __('French', 'gem-multilingual'), native_name: 'Français' },
	{ code: 'de', locale: 'de_DE', name: 'German', label: __('German', 'gem-multilingual'), native_name: 'Deutsch' },
	{ code: 'it', locale: 'it_IT', name: 'Italian', label: __('Italian', 'gem-multilingual'), native_name: 'Italiano' },
	{ code: 'pt-br', locale: 'pt_BR', name: 'Portuguese (Brazil)', label: __('Portuguese (Brazil)', 'gem-multilingual'), native_name: 'Português' },
	{ code: 'ja', locale: 'ja', name: 'Japanese', label: __('Japanese', 'gem-multilingual'), native_name: '日本語' },
	{ code: 'zh-cn', locale: 'zh_CN', name: 'Chinese (Simplified)', label: __('Chinese (Simplified)', 'gem-multilingual'), native_name: '简体中文' },
	{ code: 'ar', locale: 'ar', name: 'Arabic', label: __('Arabic', 'gem-multilingual'), native_name: 'العربية', label: __('العربية', 'gem-multilingual'), is_rtl: true },
	{ code: 'hi', locale: 'hi_IN', name: 'Hindi', label: __('Hindi', 'gem-multilingual'), native_name: 'हिन्दी' },
	{ code: 'ko', locale: 'ko_KR', name: 'Korean', label: __('Korean', 'gem-multilingual'), native_name: '한국어' },
	{ code: 'tr', locale: 'tr_TR', name: 'Turkish', label: __('Turkish', 'gem-multilingual'), native_name: 'Türkçe' },
	{ code: 'nl', locale: 'nl_NL', name: 'Dutch', label: __('Dutch', 'gem-multilingual'), native_name: 'Nederlands' },
	{ code: 'pl', locale: 'pl_PL', name: 'Polish', label: __('Polish', 'gem-multilingual'), native_name: 'Polski' },
];

const STEPS = [
	{ key: 'languages', label: () => __('Languages', 'gem-multilingual') },
	{ key: 'preferences', label: () => __('Preferences', 'gem-multilingual') },
];

/** Step heading — title + one-line sub-heading, same rhythm as StoreEngine's FormHeading. */
function StepHeading({ title, subtitle }) {
	return (
		<div>
			<h2 className="gemml-m-0 gemml-text-2xl gemml-font-bold gemml-tracking-tight gemml-text-heading">{title}</h2>
			<p className="gemml-mb-0 gemml-mt-1.5 gemml-text-sm gemml-text-description">{subtitle}</p>
		</div>
	);
}

/** Top bar: logo · compact numbered stepper · skip + close. */
function SetupBar({ stepIndex, onSkip, onClose }) {
	return (
		<div className="gemml-grid gemml-w-full gemml-grid-cols-[1fr_auto_1fr] gemml-items-center gemml-gap-6 gemml-border-b gemml-border-solid gemml-border-line gemml-bg-surface gemml-px-6 gemml-py-3.5">
			<Logo small className="gemml-justify-self-start" />

			<ol className="gemml-m-0 gemml-flex gemml-list-none gemml-flex-wrap gemml-items-center gemml-justify-center gemml-gap-x-2 gemml-gap-y-2 gemml-p-0 gemml-justify-self-center">
				{STEPS.map((step, idx) => {
					const done = stepIndex > idx;
					const active = stepIndex === idx;
					return (
						<li key={step.key} className="gemml-m-0 gemml-flex gemml-items-center gemml-gap-2">
							<span
								className={clsx(
									'gemml-flex gemml-h-6 gemml-w-6 gemml-items-center gemml-justify-center gemml-rounded-full gemml-border gemml-border-solid gemml-text-[11px] gemml-font-bold gemml-transition-colors',
									done && 'gemml-border-success gemml-bg-success gemml-text-white',
									active && 'gemml-border-primary gemml-bg-primary-light gemml-text-primary',
									!done && !active && 'gemml-border-line gemml-bg-surface gemml-text-description'
								)}
							>
								{done ? <Icon name="check" size={12} /> : idx + 1}
							</span>
							<span
								className={clsx(
									'gemml-whitespace-nowrap gemml-text-[12.5px] gemml-font-semibold',
									active ? 'gemml-text-primary' : done ? 'gemml-text-ink' : 'gemml-text-description'
								)}
							>
								{step.label()}
							</span>
							{idx !== STEPS.length - 1 && <span className="gemml-mx-1 gemml-h-px gemml-w-6 gemml-bg-line" aria-hidden="true" />}
						</li>
					);
				})}
			</ol>

			<div className="gemml-flex gemml-shrink-0 gemml-items-center gemml-gap-3 gemml-justify-self-end">
				<button
					type="button"
					onClick={onSkip}
					className="gemml-bare gemml-cursor-pointer gemml-border-0 gemml-bg-transparent gemml-text-[13px] gemml-font-semibold gemml-text-placeholder hover:gemml-text-primary"
				>
					{__('Skip', 'gem-multilingual')}
				</button>
				<button
					type="button"
					onClick={onClose}
					aria-label={__('Close setup', 'gem-multilingual')}
					className="gemml-bare gemml-flex gemml-h-8 gemml-w-8 gemml-cursor-pointer gemml-items-center gemml-justify-center gemml-rounded-full gemml-border gemml-border-solid gemml-border-line gemml-bg-body gemml-p-0 gemml-text-description hover:gemml-border-primary hover:gemml-text-ink"
				>
					<Icon name="x" size={14} />
				</button>
			</div>
		</div>
	);
}

function LanguageCard({ lang, already, picked, onToggle }) {
	return (
		<button
			type="button"
			disabled={already}
			aria-pressed={picked}
			onClick={onToggle}
			className={clsx(
				'gemml-bare gemml-relative gemml-flex gemml-flex-col gemml-gap-1 gemml-rounded-md gemml-border gemml-border-solid gemml-p-3 gemml-text-left gemml-transition-colors',
				already
					? 'gemml-cursor-not-allowed gemml-border-line gemml-bg-body gemml-opacity-60'
					: picked
						? 'gemml-cursor-pointer gemml-border-primary gemml-bg-primary-light'
						: 'gemml-cursor-pointer gemml-border-line gemml-bg-surface hover:gemml-border-primary'
			)}
		>
			<span className="gemml-text-sm gemml-font-semibold gemml-leading-tight gemml-text-ink">{lang.label || lang.name}</span>
			<span className="gemml-text-xs gemml-text-description">{lang.native_name} · {lang.code}</span>
			{already && <span className="gemml-text-[11px] gemml-font-semibold gemml-text-success">{__('Already added', 'gem-multilingual')}</span>}
			{picked && !already && (
				<span className="gemml-absolute gemml-right-3 gemml-top-3 gemml-flex gemml-h-5 gemml-w-5 gemml-items-center gemml-justify-center gemml-rounded-full gemml-bg-primary gemml-text-white" aria-hidden="true">
					<Icon name="check" size={11} />
				</span>
			)}
		</button>
	);
}

export default function Onboarding() {
	const navigate = useNavigate();
	const languages = useLanguages();
	const settings = useSettings();
	const createLang = useCreateLanguage();
	const saveSettings = useSaveSettings();

	const [screen, setScreen] = useState('welcome'); // welcome | steps | done
	const [stepIndex, setStepIndex] = useState(0);
	const [picked, setPicked] = useState([]);
	const [prefs, setPrefs] = useState({ auto_redirect_browser_lang: false, show_switcher_for_default: true });
	const [toast, setToast] = useState(null);
	const [working, setWorking] = useState(false);

	const existingCodes = new Set((languages.data || []).map((l) => l.code));
	const togglePick = (code) => setPicked((p) => (p.includes(code) ? p.filter((x) => x !== code) : [...p, code]));

	// Persist `onboarding_complete` so FirstRunGate stops bouncing back here.
	const complete = async (extra = {}) => {
		try {
			await saveSettings.mutateAsync({ onboarding_complete: true, ...extra });
			return true;
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
			return false;
		}
	};

	const exit = async () => {
		setWorking(true);
		const ok = await complete();
		setWorking(false);
		if (ok) navigate('/dashboard');
	};

	const saveLanguages = async () => {
		setWorking(true);
		try {
			for (const code of picked) {
				if (existingCodes.has(code)) continue;
				const preset = QUICK_LANGS.find((p) => p.code === code);
				if (!preset) continue;
				await createLang.mutateAsync({
					code: preset.code,
					locale: preset.locale,
					name: preset.name,
					native_name: preset.native_name,
					flag: preset.code,
					is_rtl: !!preset.is_rtl,
					active: true,
					position: 10,
				});
			}
			setPicked([]);
			setStepIndex(1);
		} catch (err) {
			setToast({ tone: 'error', message: formatErrorMessage(err) });
		} finally {
			setWorking(false);
		}
	};

	const finish = async () => {
		setWorking(true);
		const ok = await complete(prefs);
		setWorking(false);
		if (ok) setScreen('done');
	};

	// Skip advances one step; skipping the last step finishes without saving prefs.
	const skipStep = async () => {
		if (stepIndex < STEPS.length - 1) {
			setStepIndex(stepIndex + 1);
			return;
		}
		setWorking(true);
		const ok = await complete();
		setWorking(false);
		if (ok) setScreen('done');
	};

	let body;
	if (languages.isLoading || settings.isLoading) {
		body = <div className="gemml-p-6"><PageSkeleton /></div>;
	} else if (screen === 'welcome') {
		body = <Welcome onStart={() => setScreen('steps')} onSkip={exit} skipping={working} />;
	} else if (screen === 'done') {
		body = <Congratulation languageCount={(languages.data || []).length} />;
	} else {
		body = (
			<>
				<SetupBar stepIndex={stepIndex} onSkip={skipStep} onClose={exit} />
				<div className="gemml-w-full gemml-px-6 gemml-pb-10 gemml-pt-16">
					<div className="gemml-mx-auto gemml-w-full gemml-max-w-[820px]">
						{stepIndex === 0 && (
							<>
								<StepHeading
									title={__('Which languages will you offer?', 'gem-multilingual')}
									subtitle={__('Pick the languages you want visitors to switch to. You can add more any time.', 'gem-multilingual')}
								/>
								<div className="gemml-mt-6 gemml-grid gemml-grid-cols-2 gemml-gap-3 md:gemml-grid-cols-3">
									{QUICK_LANGS.map((l) => (
										<LanguageCard
											key={l.code}
											lang={l}
											already={existingCodes.has(l.code)}
											picked={picked.includes(l.code)}
											onToggle={() => togglePick(l.code)}
										/>
									))}
								</div>
							</>
						)}

						{stepIndex === 1 && (
							<>
								<StepHeading
									title={__('How should your site behave?', 'gem-multilingual')}
									subtitle={__('Two quick preferences — both can be changed later in Settings.', 'gem-multilingual')}
								/>
								<div className="gemml-mt-6 gemml-divide-y gemml-divide-solid gemml-divide-divider gemml-rounded-md gemml-border gemml-border-solid gemml-border-line gemml-bg-surface gemml-px-5">
									<SettingRow
										label={__('Redirect visitors to their browser language', 'gem-multilingual')}
										description={__('On a first visit, send people to the translation that matches their browser.', 'gem-multilingual')}
										checked={prefs.auto_redirect_browser_lang}
										onChange={(v) => setPrefs((p) => ({ ...p, auto_redirect_browser_lang: v }))}
									/>
									<SettingRow
										label={__('Show the default language in the switcher', 'gem-multilingual')}
										description={__('Lets visitors jump back to your original language.', 'gem-multilingual')}
										checked={prefs.show_switcher_for_default}
										onChange={(v) => setPrefs((p) => ({ ...p, show_switcher_for_default: v }))}
									/>
								</div>
							</>
						)}

						<div className="gemml-mt-10 gemml-flex gemml-justify-between">
							<Button variant="ghost" onClick={() => setStepIndex(stepIndex - 1)} disabled={stepIndex === 0 || working}>
								{__('Back', 'gem-multilingual')}
							</Button>
							<Button onClick={stepIndex === 0 ? saveLanguages : finish} loading={working}>
								{stepIndex === STEPS.length - 1 ? __('Finish', 'gem-multilingual') : __('Continue', 'gem-multilingual')}
								<Icon name="chevron" size={16} />
							</Button>
						</div>
					</div>
				</div>
			</>
		);
	}

	// Full-screen overlay: covers the wp-admin bar and menu, like StoreEngine's
	// standalone setup screen, so setup reads as its own focused flow.
	return (
		<div className="gemml-onboarding gemml-fixed gemml-inset-0 gemml-z-[100000] gemml-overflow-y-auto gemml-bg-surface">
			{body}
			<Toast message={toast?.message} tone={toast?.tone} onClear={() => setToast(null)} />
		</div>
	);
}
