import { router } from '@inertiajs/react';
import { usePasskeyRegister } from '@laravel/passkeys/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { settingsRequest } from '@/components/workspace/settings-request';
import { destroy, registrationOptions, store } from '@/routes/passkey';
import { update as updatePasskeyName } from '@/routes/profile/passkeys/name';

export function PasskeySettings({ passkeys }: { passkeys: { id: number; name: string }[] }) {
    const dialog = useSettingsDialog();
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState('');
    const [renaming, setRenaming] = useState(false);
    const registration = usePasskeyRegister({
        routes: { options: registrationOptions.url(), submit: store.url() },
        onSuccess: () => {
            setName('');
            if (dialog) dialog.refresh();
            else router.reload({ only: ['passkeys'] });
        },
    });

    function removePasskey(id: number, passkeyName: string) {
        if (!window.confirm(`Passkey „${passkeyName}“ entfernen?`)) return;
        setError('');
        if (dialog) {
            void settingsRequest(destroy.url(id), 'DELETE')
                .then(dialog.refresh)
                .catch(() => setError('Der Passkey konnte nicht entfernt werden.'));
            return;
        }
        router.delete(destroy.url(id), {
            preserveScroll: true,
            onError: () => setError('Der Passkey konnte nicht entfernt werden.'),
            onHttpException: () => setError('Der Passkey konnte nicht entfernt werden.'),
            onNetworkError: () => setError('Der Passkey konnte nicht entfernt werden.'),
        });
    }

    function renamePasskey(id: number) {
        setError('');
        setRenaming(true);
        if (dialog) {
            void settingsRequest(updatePasskeyName.url(id), 'PATCH', { name: editingName.trim() })
                .then(() => {
                    setEditingId(null);
                    dialog.refresh();
                })
                .catch(() => setError('Der Passkey-Name konnte nicht geändert werden.'))
                .finally(() => setRenaming(false));
            return;
        }
        router.patch(
            updatePasskeyName.url(id),
            { name: editingName.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setEditingId(null),
                onError: () => setError('Der Passkey-Name konnte nicht geändert werden.'),
                onHttpException: () => setError('Der Passkey-Name konnte nicht geändert werden.'),
                onNetworkError: () => setError('Der Passkey-Name konnte nicht geändert werden.'),
                onFinish: () => setRenaming(false),
            },
        );
    }

    return (
        <section className="grid gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
            <div className="grid gap-1">
                <h2 className="font-semibold">Passkeys</h2>
                <p className="text-sm text-muted-foreground">Melde dich mit deinem Gerät oder Passwortmanager an.</p>
            </div>
            {passkeys.length > 0 && (
                <ul className="grid gap-3">
                    {passkeys.map((item) => (
                        <li className="flex items-center justify-between gap-4" key={item.id}>
                            {editingId === item.id ? (
                                <form
                                    className="flex min-w-0 flex-1 items-center gap-2"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        renamePasskey(item.id);
                                    }}
                                >
                                    <Input
                                        aria-label="Passkey-Name"
                                        autoComplete="off"
                                        maxLength={255}
                                        required
                                        value={editingName}
                                        onChange={(event) => setEditingName(event.target.value)}
                                    />
                                    <Button type="submit" size="sm" disabled={renaming || !editingName.trim()}>
                                        Speichern
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={renaming}
                                        onClick={() => setEditingId(null)}
                                    >
                                        Abbrechen
                                    </Button>
                                </form>
                            ) : (
                                <>
                                    <span className="min-w-0 flex-1 text-sm">{item.name}</span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={registration.isLoading || renaming}
                                        aria-label={`Passkey ${item.name} umbenennen`}
                                        onClick={() => {
                                            setError('');
                                            setEditingName(item.name);
                                            setEditingId(item.id);
                                        }}
                                    >
                                        Umbenennen
                                    </Button>
                                </>
                            )}
                            <Button
                                disabled={registration.isLoading || renaming}
                                size="sm"
                                type="button"
                                variant="outline"
                                onClick={() => removePasskey(item.id, item.name)}
                            >
                                Entfernen
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    setError('');
                    void registration.register(name.trim());
                }}
            >
                <div className="grid gap-2">
                    <Label htmlFor="passkey-name">Name des Passkeys</Label>
                    <Input
                        id="passkey-name"
                        autoComplete="off"
                        maxLength={255}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Zum Beispiel: Mein Laptop"
                        required
                        value={name}
                    />
                </div>
                {(error || registration.error) && (
                    <p className="text-sm text-destructive" role="alert">
                        {error || 'Der Passkey konnte nicht eingerichtet werden. Bitte versuche es erneut.'}
                    </p>
                )}
                <Button disabled={!registration.isSupported || registration.isLoading || !name.trim()} type="submit">
                    {registration.isLoading ? 'Passkey wird eingerichtet …' : 'Passkey hinzufügen'}
                </Button>
                {!registration.isSupported && (
                    <p className="text-sm text-muted-foreground">
                        Passkeys sind in diesem Browser oder auf dieser Verbindung nicht verfügbar.
                    </p>
                )}
            </form>
        </section>
    );
}
