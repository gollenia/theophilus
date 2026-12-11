import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { store, update } from '@/routes/administration/users';

type ManagedUser = { id: number; name: string; email: string; is_admin: boolean; is_active: boolean };

function UserRow({ user, currentUserId }: { user: ManagedUser; currentUserId: number }) {
    const form = useForm({ is_admin: user.is_admin, is_active: user.is_active });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.patch(update.url(user.id), { preserveScroll: true });
    }
    return (
        <form className="grid gap-3 border-t py-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center" onSubmit={submit}>
            <div>
                <p className="font-medium">
                    {user.name}
                    {user.id === currentUserId ? ' (Du)' : ''}
                </p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.is_admin}
                    onChange={(event) => form.setData('is_admin', event.target.checked)}
                />{' '}
                Administrator
            </label>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.is_active}
                    onChange={(event) => form.setData('is_active', event.target.checked)}
                />{' '}
                Aktiv
            </label>
            <Button type="submit" variant="outline" disabled={form.processing || !form.isDirty}>
                Speichern
            </Button>
            {(form.errors.is_admin || form.errors.is_active) && (
                <p className="text-sm text-destructive">{form.errors.is_admin || form.errors.is_active}</p>
            )}
        </form>
    );
}

export default function Users({
    users,
    currentUserId,
    workspaces,
}: {
    users: ManagedUser[];
    currentUserId: number;
    workspaces: WorkspaceSummary[];
}) {
    const form = useForm({ name: '', email: '', password: '', password_confirmation: '', is_admin: false });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(store.url(), {
            onSuccess: () => form.reset(),
            onError: () => form.reset('password', 'password_confirmation'),
        });
    }
    return (
        <WorkspaceShell workspaces={workspaces}>
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <Head title="Systemeinstellungen – Benutzerverwaltung" />
                <div>
                    <h1 className="text-2xl font-semibold">Systemeinstellungen</h1>
                </div>
                <SettingsNavigation current="users" isAdmin />
                <Card>
                    <CardHeader>
                        <CardTitle>Benutzer</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {users.map((user) => (
                            <UserRow key={user.id} user={user} currentUserId={currentUserId} />
                        ))}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Benutzer anlegen</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form className="grid gap-4" onSubmit={submit}>
                            {(
                                [
                                    ['name', 'Name', 'text'],
                                    ['email', 'E-Mail-Adresse', 'email'],
                                    ['password', 'Passwort', 'password'],
                                    ['password_confirmation', 'Passwort bestätigen', 'password'],
                                ] as const
                            ).map(([field, label, type]) => (
                                <div className="grid gap-2" key={field}>
                                    <Label htmlFor={field}>{label}</Label>
                                    <Input
                                        id={field}
                                        type={type}
                                        required
                                        value={form.data[field]}
                                        onChange={(event) => form.setData(field, event.target.value)}
                                    />
                                    {form.errors[field] && (
                                        <p className="text-sm text-destructive">{form.errors[field]}</p>
                                    )}
                                </div>
                            ))}
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_admin}
                                    onChange={(event) => form.setData('is_admin', event.target.checked)}
                                />{' '}
                                Administrator
                            </label>
                            <Button disabled={form.processing} type="submit">
                                Benutzer anlegen
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </main>
        </WorkspaceShell>
    );
}
