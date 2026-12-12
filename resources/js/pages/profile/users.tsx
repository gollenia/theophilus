import { Head } from '@inertiajs/react';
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
    return (
        <SettingsPageLayout workspaces={workspaces} current="users" isAdmin={true}>
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <Head title="Systemeinstellungen – Benutzerverwaltung" />
                <div>
                    <h1 className="text-2xl font-semibold">Benutzerverwaltung</h1>
                </div>

                <section className="grid gap-4">
                    <h2 className="font-semibold">Benutzer</h2>
                    <UserTable users={users} currentUserId={currentUserId} />
                    <div className="flex justify-end">
                        <CreateUserDialog />
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
