import { backgroundRefresh } from '@/lib/background-refresh';
import '../css/app.css';

import { createInertiaApp, type ResolvedComponent, router } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { AudioRecorderProvider } from '@/components/editor/audio-recorder-provider';
import { ConfirmationProvider } from '@/components/ui/confirm-dialog';
import { Toaster } from '@/components/ui/sonner';
import { updateInboxAppBadge } from '@/components/workspace/inboxAppBadge';
import { inboxPageRefreshProps } from '@/components/workspace/inboxRefreshProps';
import { applyLocalization, type Localization } from '@/i18n';
import { registerServiceWorker } from '@/lib/service-worker';
import { initializeTheme } from '@/lib/theme';
import { initializeTranslations } from './i18n/bootstrap';
import { resources } from './i18n/resources';

const pages = import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx');

initializeTranslations(resources);
initializeTheme();
registerServiceWorker();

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
        const updateBadge = (pageProps: Record<string, unknown>) => {
            void updateInboxAppBadge(pageProps.inboxUnreadCount, navigator);
        };
        updateBadge(props.initialPage.props);
        router.on('success', (event) => updateBadge(event.detail.page.props));
        router.on('navigate', ({ detail: { page, type } }) => {
            updateBadge(page.props);
            // The history snapshot predates marking a message as read or deleting it.
            if (type === 'history' && page.component === 'inbox/index' && !page.props.selected) {
                router.reload({ ...backgroundRefresh(), only: inboxPageRefreshProps });
            }
        });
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
