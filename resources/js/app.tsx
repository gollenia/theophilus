import '../css/app.css';

import { createInertiaApp, type ResolvedComponent, router } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { AudioRecorderProvider } from '@/components/editor/audio-recorder-provider';
import { Toaster } from '@/components/ui/sonner';
import { updateInboxAppBadge } from '@/components/workspace/inboxAppBadge';
import { applyLocalization, initializeLocalization, type Localization } from '@/i18n';
import { registerServiceWorker } from '@/lib/service-worker';
import { initializeTheme } from '@/lib/theme';

const pages = import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx');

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
    async setup({ el, App, props }) {
        await initializeLocalization(props.initialPage.props.localization as Localization);
        router.on('success', ({ detail }) => {
            const values = detail.page.props.localization as Localization | undefined;
            if (values) applyLocalization(values);
        });
        const updateBadge = (pageProps: Record<string, unknown>) => {
            void updateInboxAppBadge(pageProps.inboxUnreadCount, navigator);
        };
        updateBadge(props.initialPage.props);
        router.on('success', (event) => updateBadge(event.detail.page.props));
        router.on('navigate', (event) => updateBadge(event.detail.page.props));
        createRoot(el).render(
            <AudioRecorderProvider>
                <App {...props} />
                <Toaster />
            </AudioRecorderProvider>,
        );
    },
});
