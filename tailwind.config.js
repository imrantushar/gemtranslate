/** @type {import('tailwindcss').Config} */
module.exports = {
	prefix: 'gemml-',
	important: '#gem-multilingual-admin-root',
	content: [
		'./dev_gem_multilingual/**/*.{js,jsx,ts,tsx}',
		'./includes/admin/**/*.php',
	],
	corePlugins: {
		preflight: false,
	},
	theme: {
		extend: {
			// Token names and values mirror GemCRM's palette 1:1 (see
			// gemcrm/assets/scss/Common/_global.scss) so the two admin UIs read as
			// one product family. Each color is a CSS custom property so the whole
			// palette can be retuned from one place (styles/tokens.css) instead of
			// hunting through component classNames.
			colors: {
				primary: {
					DEFAULT: 'var(--gemml-primary-color)',
					light: 'var(--gemml-primary-light)',
				},
				secondary: 'var(--gemml-secondary-color)',
				ink: 'var(--gemml-font-color)',
				muted: 'var(--gemml-warn-muted)',
				surface: 'var(--gemml-background)',
				body: 'var(--gemml-body-background)',
				line: 'var(--gemml-border-color)',
				placeholder: 'var(--gemml-placeholder)',
				heading: 'var(--gemml-heading-color)',
				label: 'var(--gemml-label-color)',
				description: 'var(--gemml-description-color)',
				edge: 'var(--gemml-border)',
				divider: 'var(--gemml-divider)',
				navactive: 'var(--gemml-nav-active-bg)',
				success: {
					DEFAULT: 'var(--gemml-success)',
					light: 'var(--gemml-success-light)',
				},
				warning: {
					DEFAULT: 'var(--gemml-warning)',
					light: 'var(--gemml-warning-light)',
				},
				danger: {
					DEFAULT: 'var(--gemml-error)',
					light: 'var(--gemml-error-light)',
				},
				// `gemml-*` kept only for callers still on the old palette names
				// during the migration; new code should use the tokens above.
				gemml: {
					primary: 'var(--gemml-primary-color)',
					'primary-hover': 'var(--gemml-primary-color)',
					muted: 'var(--gemml-warn-muted)',
					surface: 'var(--gemml-background)',
					bg: 'var(--gemml-body-background)',
					border: 'var(--gemml-border-color)',
					danger: 'var(--gemml-error)',
					success: 'var(--gemml-success)',
					warning: 'var(--gemml-warning)',
				},
			},
			fontFamily: {
				sans: ['var(--gemml-font)'],
			},
			// Coupled rem-based type scale — every size ships its correct
			// line-height, same scale as GemCRM.
			fontSize: {
				'2xs': ['0.625rem', { lineHeight: '0.875rem' }],
				11: ['0.6875rem', { lineHeight: '1rem' }],
				xs: ['0.75rem', { lineHeight: '1rem' }],
				13: ['0.8125rem', { lineHeight: '1.125rem' }],
				sm: ['0.875rem', { lineHeight: '1.25rem' }],
				15: ['0.9375rem', { lineHeight: '1.375rem' }],
				base: ['1rem', { lineHeight: '1.5rem' }],
				lg: ['1.125rem', { lineHeight: '1.75rem' }],
				xl: ['1.25rem', { lineHeight: '1.75rem' }],
				'2xl': ['1.5rem', { lineHeight: '2rem' }],
				'3xl': ['1.875rem', { lineHeight: '2.25rem' }],
			},
			boxShadow: {
				card: 'var(--gemml-shadow)',
				gemml: 'var(--gemml-shadow)',
			},
			borderRadius: {
				gemml: '4px',
			},
		},
	},
	plugins: [
		require('@tailwindcss/forms'),
		require('@tailwindcss/typography'),
	],
};
