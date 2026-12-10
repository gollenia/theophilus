import '../css/landing.css';
import { createRoot } from 'react-dom/client';
import { LandingPage } from '@/components/landing/landing-page';

declare global {
    interface Window {
        THEOPHILUS_APP_URL?: string;
    }
}

const appUrl = window.THEOPHILUS_APP_URL;
if (!appUrl) throw new Error('APP_URL für die Landingpage ist nicht konfiguriert.');
const root = document.getElementById('landing-root');
if (!root) throw new Error('Das Landingpage-Element fehlt.');
createRoot(root).render(<LandingPage appUrl={appUrl} />);
