import * as ReactRouter from 'react-router-dom';
import * as ReactQuery from '@tanstack/react-query';
import * as m0 from './components/Button';
import * as m1 from './components/Card';
import * as m2 from './components/HeaderNav';
import * as m3 from './components/Icon';
import * as m4 from './components/Input';
import * as m5 from './components/Layout';
import * as m6 from './components/Modal';
import * as m7 from './components/OptionMenu';
import * as m8 from './components/PageHeader';
import * as m9 from './components/Pagination';
import * as m10 from './components/SearchBox';
import * as m11 from './components/SidebarLayout';
import * as m12 from './components/Skeleton';
import * as m13 from './components/StatusPill';
import * as m14 from './components/StatusTabs';
import * as m15 from './components/Stepper';
import * as m16 from './components/Switch';
import * as m17 from './components/Toast';
import * as m18 from './components/TokenField';
import * as m19 from './components/Topbar';
import * as m20 from './components/TopbarActions';
import * as m21 from './components/nav';
import * as m22 from './components/ui/Button';
import * as m23 from './components/ui/Select';
import * as m24 from './components/ui/Table';
import * as m25 from './components/ui/cx';
import * as m26 from './components/ui/form';
import * as m27 from './components/ui/index';
import * as m28 from './components/ui/layout';
import * as m29 from './components/ui/shell';
import * as m30 from './components/ui/typography';
import * as m31 from './hooks/useLanguages';
import * as m32 from './hooks/useMigration';
import * as m33 from './hooks/usePackages';
import * as m34 from './hooks/usePatterns';
import * as m35 from './hooks/usePostFields';
import * as m36 from './hooks/usePostTypes';
import * as m37 from './hooks/usePosts';
import * as m38 from './hooks/useSettings';
import * as m39 from './hooks/useStrings';
import * as m40 from './hooks/useTerms';
import * as m41 from './lib/aiTranslate';
import * as m42 from './lib/api';
import * as m43 from './lib/currentUser';
import * as m44 from './lib/format';
import * as m45 from './lib/gemmlApi';
import * as m46 from './lib/media';
import * as m47 from './lib/query-client';
import * as m48 from './lib/segment';
import * as m49 from './lib/statusLabel';
import * as m50 from './lib/store';
import * as m51 from './lib/theme';
import * as m52 from './lib/tokens';

/**
 * Modules an add-on reuses instead of bundling its own copy. Add-ons hook into
 * the app through the `gemml.*` filters and read these from here.
 */
window.gemmlShared = {
	'react-router-dom': ReactRouter,
	'@tanstack/react-query': ReactQuery,
	'components/Button': m0,
	'components/Card': m1,
	'components/HeaderNav': m2,
	'components/Icon': m3,
	'components/Input': m4,
	'components/Layout': m5,
	'components/Modal': m6,
	'components/OptionMenu': m7,
	'components/PageHeader': m8,
	'components/Pagination': m9,
	'components/SearchBox': m10,
	'components/SidebarLayout': m11,
	'components/Skeleton': m12,
	'components/StatusPill': m13,
	'components/StatusTabs': m14,
	'components/Stepper': m15,
	'components/Switch': m16,
	'components/Toast': m17,
	'components/TokenField': m18,
	'components/Topbar': m19,
	'components/TopbarActions': m20,
	'components/nav': m21,
	'components/ui/Button': m22,
	'components/ui/Select': m23,
	'components/ui/Table': m24,
	'components/ui/cx': m25,
	'components/ui/form': m26,
	'components/ui/index': m27,
	'components/ui/layout': m28,
	'components/ui/shell': m29,
	'components/ui/typography': m30,
	'hooks/useLanguages': m31,
	'hooks/useMigration': m32,
	'hooks/usePackages': m33,
	'hooks/usePatterns': m34,
	'hooks/usePostFields': m35,
	'hooks/usePostTypes': m36,
	'hooks/usePosts': m37,
	'hooks/useSettings': m38,
	'hooks/useStrings': m39,
	'hooks/useTerms': m40,
	'lib/aiTranslate': m41,
	'lib/api': m42,
	'lib/currentUser': m43,
	'lib/format': m44,
	'lib/gemmlApi': m45,
	'lib/media': m46,
	'lib/query-client': m47,
	'lib/segment': m48,
	'lib/statusLabel': m49,
	'lib/store': m50,
	'lib/theme': m51,
	'lib/tokens': m52,
};
