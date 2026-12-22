import i18n from 'i18next';
import { useMemo, useSyncExternalStore } from 'react';
import { initReactI18next } from 'react-i18next';
import { createFormatters, type RegionalFormat } from './formatters';
import { resources } from './resources';

export type Language = keyof typeof resources;
export type Preferences = { locale: Language; regional_format: RegionalFormat };
export type Localization = Preferences & { languages: Language[]; formats: RegionalFormat[] };

const listeners = new Set<() => void>();
let current: Localization;

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export async function initializeLocalization(values: Localization) {
    current = values;
    await i18n.use(initReactI18next).init({
        resources,
        lng: values.locale,
        fallbackLng: 'de',
        defaultNS: 'common',
        interpolation: { escapeValue: false },
        returnEmptyString: false,
    });
    document.documentElement.lang = values.locale;
}

export function applyLocalization(values: Localization) {
    if (current.locale === values.locale && current.regional_format === values.regional_format) return;
    current = values;
    document.documentElement.lang = values.locale;
    if (i18n.language !== values.locale) void i18n.changeLanguage(values.locale);
    for (const listener of listeners) listener();
}

export function useLocalization() {
    return useSyncExternalStore(subscribe, () => current);
}

export function useFormatters() {
    const { regional_format } = useLocalization();
    return useMemo(() => createFormatters(regional_format), [regional_format]);
}
