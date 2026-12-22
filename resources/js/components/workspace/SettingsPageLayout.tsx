import { router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import type { SettingsPage } from '@/components/workspace/settingsNavigationItems';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';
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
    const { t } = useTranslation('settings');
    const dialog = useSettingsDialog();

    const content = (
        <div className="flex h-full min-h-0 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
            <aside className="shrink-0 border-b border-neutral-300 px-4 py-5 md:w-60 md:overflow-y-auto md:border-r md:border-b-0 dark:border-neutral-700">
                <h1 className="mb-5 px-2 text-lg font-semibold">{t('title')}</h1>
                <SettingsNavigation current={current} isAdmin={isAdmin} />
            </aside>
            <div className="min-w-0 flex-1 md:overflow-y-auto">{children}</div>
        </div>
    );
    if (dialog) return children;
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Dialog
                defaultOpen
                onOpenChange={(open) => {
                    if (!open) router.visit(workspacesIndex());
                }}
            >
                <DialogContent className="block h-[min(85dvh,52rem)] w-[calc(100%-2rem)] overflow-hidden p-0 sm:max-w-5xl">
                    <DialogTitle className="sr-only">{t('title')}</DialogTitle>
                    <DialogDescription className="sr-only">{t('description')}</DialogDescription>
                    {content}
                </DialogContent>
            </Dialog>
        </WorkspaceShell>
    );
}
