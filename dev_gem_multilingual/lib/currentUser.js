/**
 * Current user's access level, injected by PHP into `window.gemml.currentUser`.
 * Managers (admins) see the whole app; translators only see their assigned work.
 */
const USER = (typeof window !== 'undefined' && window.gemml && window.gemml.currentUser) || {};

export const canManage = !!USER.canManage;
