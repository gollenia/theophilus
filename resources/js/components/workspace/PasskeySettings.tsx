import { router } from '@inertiajs/react';
import { usePasskeyRegister } from '@laravel/passkeys/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { destroy, registrationOptions, store } from '@/routes/passkey';

export function PasskeySettings({ passkeys }: { passkeys: { id: number; name: string }[] }) {
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const registration = usePasskeyRegister({
        routes: { options: registrationOptions.url(), submit: store.url() },
        onSuccess: () => {
            setName('');
            router.reload({ only: ['passkeys'] });
        },
    });

    function removePasskey(id: number, passkeyName: string) {
        if (!window.confirm(`Passkey „${passkeyName}“ entfernen?`)) return;
        setError('');
        router.delete(destroy.url(id), {
            preserveScroll: true,
            onError: () => setError('Der Passkey konnte nicht entfernt werden.'),
            onHttpException: () => setError('Der Passkey konnte nicht entfernt werden.'),
            onNetworkError: () => setError('Der Passkey konnte nicht entfernt werden.'),
        });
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
                            <span className="text-sm">{item.name}</span>
                            <Button
                                disabled={registration.isLoading}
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
