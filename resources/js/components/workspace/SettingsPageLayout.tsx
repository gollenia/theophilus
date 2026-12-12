import { router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { SETTINGS_FRAME_NAME, type SettingsPage } from '@/components/workspace/settingsNavigationItems';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';
import { setDarkMode } from '@/lib/theme';
import { index as workspacesIndex } from '@/routes/workspaces';

export function SettingsPageLayout({
    children,
    current,
    workspaces,
    isAdmin,
}: {
    children: ReactNode;
    current: SettingsPage;
    workspaces: WorkspaceSummary[];
    isAdmin: boolean;
}) {
    const embedded = typeof window !== 'undefined' && window.parent !== window && window.name === SETTINGS_FRAME_NAME;
    const { auth, googleCalendarConnected } = usePage<{
        auth: { user: { name: string; email: string; avatar_path?: string | null; updated_at?: string | null } };
        googleCalendarConnected?: boolean;
    }>().props;
    const userSnapshot = JSON.stringify(auth.user);
    const previousUser = useRef(userSnapshot);
    const previousCalendar = useRef(googleCalendarConnected);
    useEffect(() => {
        if (!embedded) return;
        try {
            setDarkMode(window.parent.document.documentElement.classList.contains('dark'));
        } catch {
            // A cross-origin parent cannot share its theme.
        }
    }, [embedded]);
    useEffect(() => {
        if (embedded && previousUser.current !== userSnapshot) {
            window.parent.postMessage({ type: 'theophilus:settings-user-updated' }, window.location.origin);
        }
        previousUser.current = userSnapshot;
    }, [embedded, userSnapshot]);
    useEffect(() => {
        if (embedded && previousCalendar.current !== googleCalendarConnected) {
            window.parent.postMessage({ type: 'theophilus:settings-calendar-updated' }, window.location.origin);
        }
        previousCalendar.current = googleCalendarConnected;
    }, [embedded, googleCalendarConnected]);
    useEffect(() => {
        if (!embedded) return;
        function onKeyDown(event: KeyboardEvent) {
            if (
                event.key !== 'Escape' ||
                event.defaultPrevented ||
                document.querySelector('[data-slot="dialog-content"]')
            )
                return;
            event.preventDefault();
            window.parent.postMessage({ type: 'theophilus:settings-close' }, window.location.origin);
        }
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [embedded]);

    const content = (
        <div className="flex h-full min-h-0 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
            <aside className="shrink-0 border-b border-neutral-300 px-4 py-5 md:w-60 md:overflow-y-auto md:border-r md:border-b-0 dark:border-neutral-700">
                <h1 className="mb-5 px-2 text-lg font-semibold">Einstellungen</h1>
                <SettingsNavigation current={current} isAdmin={isAdmin} />
            </aside>
            <div className="min-w-0 flex-1 md:overflow-y-auto">{children}</div>
        </div>
    );
    if (embedded) return <div className="h-dvh overflow-hidden bg-background text-foreground">{content}</div>;
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Dialog
                defaultOpen
                onOpenChange={(open) => {
                    if (!open) router.visit(workspacesIndex());
                }}
            >
                <DialogContent className="block h-[min(85dvh,52rem)] w-[calc(100%-2rem)] overflow-hidden p-0 sm:max-w-5xl">
                    <DialogTitle className="sr-only">Einstellungen</DialogTitle>
                    <DialogDescription className="sr-only">Persönliche Einstellungen und Verwaltung</DialogDescription>
                    {content}
                </DialogContent>
            </Dialog>
        </WorkspaceShell>
    );
}
