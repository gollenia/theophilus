import '../css/landing.css';
import { createRoot } from 'react-dom/client';
import { LandingPage } from '@/components/landing/landing-page';
import { initializeTranslations } from '@/i18n/bootstrap';
import common from '@/locales/de/common.json';

declare global {
    interface Window {
        THEOPHILUS_APP_URL?: string;
    }
}

const appUrl = window.THEOPHILUS_APP_URL;
if (!appUrl) throw new Error('APP_URL für die Landingpage ist nicht konfiguriert.');
const root = document.getElementById('landing-root');
if (!root) throw new Error('Das Landingpage-Element fehlt.');
initializeTranslations({ de: { common } });
createRoot(root).render(<LandingPage appUrl={appUrl} />);
