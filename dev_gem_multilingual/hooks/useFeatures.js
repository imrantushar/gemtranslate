/**
 * Pro feature flags, injected by PHP into `window.gemml.features`. Free ships
 * them all false; gem-multilingual-pro flips them true. Pure reads — no network.
 */
const FLAGS = (typeof window !== 'undefined' && window.gemml && window.gemml.features) || {};

export function hasFeature(key) {
	return !!FLAGS[key];
}

export function useFeatures() {
	return FLAGS;
}

export function useFeature(key) {
	return hasFeature(key);
}
