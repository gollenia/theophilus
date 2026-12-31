import '../css/app.css';

import { createInertiaApp, type ResolvedComponent, router } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { setCatalogUser } from '@/components/catalogs/catalogIndex';
import { AudioRecorderProvider } from '@/components/editor/audio-recorder-provider';
import { ConfirmationProvider } from '@/components/ui/confirm-dialog';
import { Toaster } from '@/components/ui/sonner';
import { updateInboxAppBadge } from '@/components/workspace/inboxAppBadge';
import { applyLocalization, type Localization } from '@/i18n';
import { registerServiceWorker } from '@/lib/service-worker';
import { initializeTheme } from '@/lib/theme';
import { initializeTranslations } from './i18n/bootstrap';
import { resources } from './i18n/resources';

const pages = import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx');

initializeTranslations(resources);
initializeTheme();
registerServiceWorker(import.meta.url);

void createInertiaApp({
    resolve: (name) => {
        const page = pages[`./pages/${name}.tsx`];

        if (!page) {
            return Promise.reject(new Error(`Inertia page not found: ${name}`));
        }

        return page().then((module) => module.default);
    },
    setup({ el, App, props }) {
        applyLocalization(props.initialPage.props.localization as Localization);
        router.on('success', ({ detail }) => {
            const values = detail.page.props.localization as Localization | undefined;
            if (values) applyLocalization(values);
        });
        const updateSession = (pageProps: Record<string, unknown>) => {
            const auth = pageProps.auth as { user: { id: number } | null } | undefined;
            if (auth) setCatalogUser(auth.user?.id ?? null);
            void updateInboxAppBadge(pageProps.inboxUnreadCount, navigator);
        };
        updateSession(props.initialPage.props);
        router.on('success', (event) => updateSession(event.detail.page.props));
        router.on('navigate', ({ detail: { page } }) => updateSession(page.props));
        createRoot(el).render(
            <AudioRecorderProvider>
                <ConfirmationProvider>
                    <App {...props} />
                </ConfirmationProvider>
                <Toaster />
            </AudioRecorderProvider>,
        );
    },
});
