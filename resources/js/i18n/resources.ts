import deCommon from '../locales/de/common.json';
import deSettings from '../locales/de/settings.json';
import enCommon from '../locales/en/common.json';
import enSettings from '../locales/en/settings.json';

export const resources = {
    de: { common: deCommon, settings: deSettings },
    en: { common: enCommon, settings: enSettings },
} as const;
