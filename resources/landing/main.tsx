import '../css/landing.css';
import { createRoot } from 'react-dom/client';
import { LandingPage } from '@/components/landing/landing-page';
import { initializeTranslations } from '@/i18n/bootstrap';
import deCommon from '@/locales/de/common.json';
import enCommon from '@/locales/en/common.json';
import de from './locales/de.json';
import en from './locales/en.json';

declare global {
    interface Window {
        THEOPHILUS_APP_URL?: string;
    }
}

const appUrl = window.THEOPHILUS_APP_URL;
if (!appUrl) throw new Error('APP_URL für die Landingpage ist nicht konfiguriert.');
const root = document.getElementById('landing-root');
if (!root) throw new Error('Das Landingpage-Element fehlt.');
document.documentElement.lang =
    navigator.languages.map((tag) => tag.split('-')[0].toLowerCase()).find((lang) => lang === 'de' || lang === 'en') ??
    'de';
initializeTranslations({ de: { common: deCommon, landing: de }, en: { common: enCommon, landing: en } });
createRoot(root).render(<LandingPage appUrl={appUrl} />);
