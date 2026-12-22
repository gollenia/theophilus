import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { CreateUserDialog } from '@/components/workspace/CreateUserDialog';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { type ManagedUser, UserTable } from '@/components/workspace/UserTable';

export default function Users({
    users,
    currentUserId,
    workspaces,
}: {
    users: ManagedUser[];
    currentUserId: number;
    workspaces: WorkspaceSummary[];
}) {
    const { t } = useTranslation('settings');
    return (
        <SettingsPageLayout workspaces={workspaces} current="users" isAdmin={true}>
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <Head title={t('users.page')} />
                <div>
                    <h1 className="text-2xl font-semibold">{t('users.title')}</h1>
                </div>

                <section className="grid gap-4">
                    <h2 className="font-semibold">{t('users.list')}</h2>
                    <UserTable users={users} currentUserId={currentUserId} />
                    <div className="flex justify-end">
                        <CreateUserDialog />
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
