import i18n, { type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';

// Shared dialogs can render before Inertia resolves its first page, or outside Inertia entirely.
export function initializeTranslations(resources: Resource) {
    void i18n.use(initReactI18next).init({
        resources,
        lng: document.documentElement.lang || 'de',
        fallbackLng: 'de',
        defaultNS: 'common',
        interpolation: { escapeValue: false },
        returnEmptyString: false,
        initAsync: false,
    });
}
