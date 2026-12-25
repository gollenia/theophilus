import deAccess from '../locales/de/access.json';
import deBible from '../locales/de/bible.json';
import deCatalog from '../locales/de/catalog.json';
import deCollections from '../locales/de/collections.json';
import deCommon from '../locales/de/common.json';
import deDashboard from '../locales/de/dashboard.json';
import deEditor from '../locales/de/editor.json';
import deLibrary from '../locales/de/library.json';
import deNavigation from '../locales/de/navigation.json';
import dePlanning from '../locales/de/planning.json';
import deSettings from '../locales/de/settings.json';
import deSnippets from '../locales/de/snippets.json';
import deWorkspace from '../locales/de/workspace.json';
import enAccess from '../locales/en/access.json';
import enBible from '../locales/en/bible.json';
import enCatalog from '../locales/en/catalog.json';
import enCollections from '../locales/en/collections.json';
import enCommon from '../locales/en/common.json';
import enDashboard from '../locales/en/dashboard.json';
import enEditor from '../locales/en/editor.json';
import enLibrary from '../locales/en/library.json';
import enNavigation from '../locales/en/navigation.json';
import enPlanning from '../locales/en/planning.json';
import enSettings from '../locales/en/settings.json';
import enSnippets from '../locales/en/snippets.json';
import enWorkspace from '../locales/en/workspace.json';

export const resources = {
    de: {
        access: deAccess,
        library: deLibrary,
        dashboard: deDashboard,
        planning: dePlanning,
        bible: deBible,
        collections: deCollections,
        common: deCommon,
        editor: deEditor,
        navigation: deNavigation,
        settings: deSettings,
        catalog: deCatalog,
        snippets: deSnippets,
        workspace: deWorkspace,
    },
    en: {
        access: enAccess,
        library: enLibrary,
        dashboard: enDashboard,
        planning: enPlanning,
        bible: enBible,
        collections: enCollections,
        common: enCommon,
        editor: enEditor,
        navigation: enNavigation,
        settings: enSettings,
        catalog: enCatalog,
        snippets: enSnippets,
        workspace: enWorkspace,
    },
} as const;
