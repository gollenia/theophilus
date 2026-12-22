import deCommon from '../locales/de/common.json';
import deNavigation from '../locales/de/navigation.json';
import deSettings from '../locales/de/settings.json';
import enCommon from '../locales/en/common.json';
import enNavigation from '../locales/en/navigation.json';
import enSettings from '../locales/en/settings.json';

export const resources = {
    de: { common: deCommon, navigation: deNavigation, settings: deSettings },
    en: { common: enCommon, navigation: enNavigation, settings: enSettings },
} as const;
