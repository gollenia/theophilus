import { Form, Head, router } from '@inertiajs/react';
import { usePasskeyRegister } from '@laravel/passkeys/react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProfileAvatar } from '@/components/workspace/ProfileAvatar';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { destroy, registrationOptions, store } from '@/routes/passkey';
import { store as confirmPassword } from '@/routes/password/confirm';
import { update as updateProfileInformation } from '@/routes/user-profile-information';

interface ProfileEditProps {
    auth: {
        user: {
            name: string;
            email: string;
            is_admin: boolean;
            avatar_path?: string | null;
            updated_at?: string | null;
        };
    };
    workspaces: WorkspaceSummary[];
    passkeys: { id: number; name: string; created_at: string; last_used_at: string | null }[];
}

export default function ProfileEdit({ auth, workspaces, passkeys }: ProfileEditProps) {
    const updateProfile = updateProfileInformation();
    const [passkeyName, setPasskeyName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmationError, setConfirmationError] = useState('');
    const [confirming, setConfirming] = useState(false);
    const passkey = usePasskeyRegister({
        routes: { options: registrationOptions.url(), submit: store.url() },
        onSuccess: () => {
            setPasskeyName('');
            router.reload({ only: ['passkeys'] });
        },
    });

    async function confirmCurrentPassword(): Promise<boolean> {
        setConfirmationError('');
        if (!password) {
            setConfirmationError('Bitte gib dein Passwort zur Bestätigung ein.');
            return false;
        }
        setConfirming(true);
        try {
            const response = await fetch(confirmPassword.url(), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: JSON.stringify({ password }),
            });
            if (!response.ok) {
                setConfirmationError(
                    response.status === 422
                        ? 'Das Passwort ist nicht korrekt.'
                        : 'Die Bestätigung ist fehlgeschlagen. Bitte versuche es erneut.',
                );
                return false;
            }
            setPassword('');
            return true;
        } catch {
            setConfirmationError('Die Bestätigung ist fehlgeschlagen. Bitte versuche es erneut.');
            return false;
        } finally {
            setConfirming(false);
        }
    }

    async function addPasskey(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (await confirmCurrentPassword()) {
            await passkey.register(passkeyName.trim());
        }
    }

    async function removePasskey(id: number, name: string): Promise<void> {
        if (window.confirm(`Passkey „${name}“ entfernen?`) && (await confirmCurrentPassword())) {
            router.delete(destroy.url(id), { preserveScroll: true });
        }
    }

    return (
        <>
            <Head title="Einstellungen" />

            <WorkspaceShell workspaces={workspaces}>
                <section className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-2xl flex-col gap-6 px-8 py-12">
                    <h1 className="text-2xl font-semibold">Einstellungen</h1>
                    <SettingsNavigation current="profile" isAdmin={auth.user.is_admin} />
                    <ProfileAvatar user={auth.user} />
                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Profil</CardTitle>
                            <CardDescription>Aktualisiere deinen Namen und deine E-Mail-Adresse.</CardDescription>
                        </CardHeader>
                        <Form action={updateProfile.url} method={updateProfile.method}>
                            {({ errors, processing, recentlySuccessful }) => (
                                <>
                                    <CardContent className="grid gap-5">
                                        <div className="grid gap-2">
                                            <Label htmlFor="name">Name</Label>
                                            <Input defaultValue={auth.user.name} id="name" name="name" required />
                                            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="email">E-Mail-Adresse</Label>
                                            <Input
                                                defaultValue={auth.user.email}
                                                id="email"
                                                name="email"
                                                required
                                                type="email"
                                            />
                                            {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                                        </div>
                                    </CardContent>
                                    <CardFooter className="justify-between gap-4">
                                        <p aria-live="polite" className="text-sm text-muted-foreground">
                                            {recentlySuccessful ? 'Profil gespeichert.' : ''}
                                        </p>
                                        <Button disabled={processing} type="submit">
                                            Speichern
                                        </Button>
                                    </CardFooter>
                                </>
                            )}
                        </Form>
                    </Card>
                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Passkeys</CardTitle>
                            <CardDescription>Melde dich mit deinem Gerät oder Passwortmanager an.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-5">
                            {passkeys.length > 0 && (
                                <ul className="grid gap-3">
                                    {passkeys.map((item) => (
                                        <li className="flex items-center justify-between gap-4" key={item.id}>
                                            <span className="text-sm">{item.name}</span>
                                            <Button
                                                disabled={confirming}
                                                onClick={() => void removePasskey(item.id, item.name)}
                                                size="sm"
                                                type="button"
                                                variant="outline"
                                            >
                                                Entfernen
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <form className="grid gap-4" onSubmit={(event) => void addPasskey(event)}>
                                <div className="grid gap-2">
                                    <Label htmlFor="passkey-name">Name des Passkeys</Label>
                                    <Input
                                        id="passkey-name"
                                        maxLength={255}
                                        onChange={(event) => setPasskeyName(event.target.value)}
                                        placeholder="Zum Beispiel: Mein Laptop"
                                        required
                                        value={passkeyName}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="confirm-password">Passwort zur Bestätigung</Label>
                                    <Input
                                        autoComplete="current-password"
                                        id="confirm-password"
                                        onChange={(event) => setPassword(event.target.value)}
                                        required
                                        type="password"
                                        value={password}
                                    />
                                </div>
                                {(confirmationError || passkey.error) && (
                                    <p className="text-sm text-destructive" role="alert">
                                        {confirmationError ||
                                            'Der Passkey konnte nicht eingerichtet werden. Bitte versuche es erneut.'}
                                    </p>
                                )}
                                <Button
                                    disabled={
                                        !passkey.isSupported || confirming || passkey.isLoading || !passkeyName.trim()
                                    }
                                    type="submit"
                                >
                                    {confirming || passkey.isLoading
                                        ? 'Passkey wird eingerichtet …'
                                        : 'Passkey hinzufügen'}
                                </Button>
                                {!passkey.isSupported && (
                                    <p className="text-sm text-muted-foreground">
                                        Passkeys sind in diesem Browser oder auf dieser Verbindung nicht verfügbar.
                                    </p>
                                )}
                            </form>
                        </CardContent>
                    </Card>
                </section>
            </WorkspaceShell>
        </>
    );
}
