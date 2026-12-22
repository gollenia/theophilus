import { usePage } from '@inertiajs/react';
import { type ComponentType, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
    SettingsNavigation,
    type SettingsPage,
    settingsNavigationUrl,
} from '@/components/workspace/SettingsNavigation';
import { SettingsDialogContext } from '@/components/workspace/settings-dialog-context';

const pages = {
    profile: () => import('@/pages/profile/edit'),
    calendar: () => import('@/pages/profile/google-calendar'),
    openai: () => import('@/pages/profile/openai'),
    mcp: () => import('@/pages/profile/mcp'),
    users: () => import('@/pages/profile/users'),
    smtp: () => import('@/pages/profile/smtp'),
    about: () => import('@/pages/profile/about'),
};

type LoadedPage = { component: ComponentType<Record<string, unknown>>; props: Record<string, unknown> };

export function SettingsDialog({ page, onClose }: { page: SettingsPage | null; onClose: () => void }) {
    const { t } = useTranslation(['settings', 'common']);
    const {
        version,
        props: { auth },
    } = usePage<{ auth: { user: { is_admin: boolean } } }>();
    const [current, setCurrent] = useState<SettingsPage>('profile');
    const [loaded, setLoaded] = useState<LoadedPage | null>(null);
    const [error, setError] = useState(false);
    const [revision, setRevision] = useState(0);
    const requestId = useRef(0);
    const refresh = useCallback(() => setRevision((value) => value + 1), []);

    useEffect(() => {
        if (page) setCurrent(page);
    }, [page]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: A new revision explicitly reloads the current settings page.
    useEffect(() => {
        if (!page) return;
        const id = ++requestId.current;
        const controller = new AbortController();
        setError(false);
        void Promise.all([
            fetch(settingsNavigationUrl(current), {
                signal: controller.signal,
                headers: {
                    Accept: 'text/html, application/xhtml+xml',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Inertia': 'true',
                    'X-Inertia-Version': version ?? '',
                },
            }).then(async (response) => {
                if (!response.ok || !response.headers.get('X-Inertia')) throw new Error('Unable to load settings');
                return response.json() as Promise<{ props: Record<string, unknown> }>;
            }),
            pages[current](),
        ])
            .then(([data, module]) => {
                if (requestId.current === id)
                    setLoaded({
                        component: module.default as ComponentType<Record<string, unknown>>,
                        props: data.props,
                    });
            })
            .catch(() => {
                if (!controller.signal.aborted && requestId.current === id) setError(true);
            });
        return () => {
            controller.abort();
        };
    }, [page, current, version, revision]);

    function select(next: SettingsPage) {
        if (next === current) return;
        setLoaded(null);
        setCurrent(next);
    }

    const PageComponent = loaded?.component;
    return (
        <Dialog
            open={page !== null}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            {page && (
                <DialogContent className="block h-[min(85dvh,52rem)] w-[calc(100%-2rem)] overflow-hidden p-0 sm:max-w-5xl">
                    <DialogTitle className="sr-only">{t('title')}</DialogTitle>
                    <DialogDescription className="sr-only">{t('description')}</DialogDescription>
                    <div className="flex h-full min-h-0 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
                        <aside className="shrink-0 border-b border-neutral-300 px-4 py-5 md:w-60 md:overflow-y-auto md:border-r md:border-b-0 dark:border-neutral-700">
                            <h1 className="mb-5 px-2 text-lg font-semibold">{t('title')}</h1>
                            <SettingsNavigation current={current} isAdmin={auth.user.is_admin} onSelect={select} />
                        </aside>
                        <div className="min-w-0 flex-1 md:overflow-y-auto">
                            {error ? (
                                <p role="alert" className="p-8">
                                    {t('failed')}{' '}
                                    <button type="button" className="underline" onClick={refresh}>
                                        {t('common:retry')}
                                    </button>
                                </p>
                            ) : PageComponent ? (
                                <SettingsDialogContext.Provider value={{ refresh }}>
                                    <PageComponent {...loaded.props} />
                                </SettingsDialogContext.Provider>
                            ) : (
                                <p className="p-8 text-sm text-muted-foreground" role="status">
                                    {t('loading')}
                                </p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            )}
        </Dialog>
    );
}
