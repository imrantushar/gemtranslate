const defaultConfig = require('@wordpress/scripts/config/webpack.config');
const path = require('path');

const GEMML_VERSION = '1.0.1';

module.exports = {
	...defaultConfig,
	entry: {
		backend: path.resolve(__dirname, 'dev_gem_multilingual/index.jsx'),
		editor: path.resolve(__dirname, 'dev_gem_multilingual/editor/index.jsx'),
	},
	output: {
		filename: `[name].${GEMML_VERSION}.js`,
		path: path.resolve(__dirname, 'assets/build'),
	},
	resolve: {
		...defaultConfig.resolve,
		extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
		alias: {
			...(defaultConfig.resolve?.alias || {}),
			'@Components': path.resolve(__dirname, 'dev_gem_multilingual/components/'),
			'@Containers': path.resolve(__dirname, 'dev_gem_multilingual/containers/'),
			'@Hooks': path.resolve(__dirname, 'dev_gem_multilingual/hooks/'),
			'@Lib': path.resolve(__dirname, 'dev_gem_multilingual/lib/'),
			'@Styles': path.resolve(__dirname, 'dev_gem_multilingual/styles/'),
		},
	},
};
