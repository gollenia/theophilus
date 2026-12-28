import { router } from '@inertiajs/react';
import { usePasskeyRegister } from '@laravel/passkeys/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { settingsRequest } from '@/components/workspace/settings-request';
import { destroy, registrationOptions, store } from '@/routes/passkey';
import { update as updatePasskeyName } from '@/routes/profile/passkeys/name';

export function PasskeySettings({ passkeys }: { passkeys: { id: number; name: string }[] }) {
    const { t } = useTranslation(['settings', 'navigation', 'common']);
    const ask = useConfirmation();
    const dialog = useSettingsDialog();
    const [name, setName] = useState('');
    const [error, setError] = useState<'passkeys.renameFailed' | 'passkeys.removeFailed' | null>(null);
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

    async function removePasskey(id: number, passkeyName: string) {
        if (!(await ask(t('passkeys.confirm', { name: passkeyName }), t('navigation:actions.remove')))) return;
        setError(null);
        if (dialog) {
            void settingsRequest(destroy.url(id), 'DELETE')
                .then(dialog.refresh)
                .catch(() => setError('passkeys.removeFailed'));
            return;
        }
        router.delete(destroy.url(id), {
            preserveScroll: true,
            onError: () => setError('passkeys.removeFailed'),
            onHttpException: () => setError('passkeys.removeFailed'),
            onNetworkError: () => setError('passkeys.removeFailed'),
        });
    }

    function renamePasskey(id: number) {
        setError(null);
        setRenaming(true);
        if (dialog) {
            void settingsRequest(updatePasskeyName.url(id), 'PATCH', { name: editingName.trim() })
                .then(() => {
                    setEditingId(null);
                    dialog.refresh();
                })
                .catch(() => setError('passkeys.renameFailed'))
                .finally(() => setRenaming(false));
            return;
        }
        router.patch(
            updatePasskeyName.url(id),
            { name: editingName.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setEditingId(null),
                onError: () => setError('passkeys.renameFailed'),
                onHttpException: () => setError('passkeys.renameFailed'),
                onNetworkError: () => setError('passkeys.renameFailed'),
                onFinish: () => setRenaming(false),
            },
        );
    }

    return (
        <section className="grid gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
            <div className="grid gap-1">
                <h2 className="font-semibold">{t('passkeys.title')}</h2>
                <p className="text-sm text-muted-foreground">{t('passkeys.hint')}</p>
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
                                        aria-label={t('passkeys.label')}
                                        autoComplete="off"
                                        maxLength={255}
                                        required
                                        value={editingName}
                                        onChange={(event) => setEditingName(event.target.value)}
                                    />
                                    <Button type="submit" size="sm" disabled={renaming || !editingName.trim()}>
                                        {t('common:save')}
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={renaming}
                                        onClick={() => setEditingId(null)}
                                    >
                                        {t('common:cancel')}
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
                                        aria-label={t('passkeys.rename', { name: item.name })}
                                        onClick={() => {
                                            setError(null);
                                            setEditingName(item.name);
                                            setEditingId(item.id);
                                        }}
                                    >
                                        {t('navigation:actions.rename')}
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
                                {t('navigation:actions.remove')}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    setError(null);
                    void registration.register(name.trim());
                }}
            >
                <div className="grid gap-2">
                    <Label htmlFor="passkey-name">{t('passkeys.name')}</Label>
                    <Input
                        id="passkey-name"
                        autoComplete="off"
                        maxLength={255}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={t('passkeys.example')}
                        required
                        value={name}
                    />
                </div>
                {(error || registration.error) && (
                    <p className="text-sm text-destructive" role="alert">
                        {t(error ?? 'passkeys.failed')}
                    </p>
                )}
                <Button disabled={!registration.isSupported || registration.isLoading || !name.trim()} type="submit">
                    {registration.isLoading ? t('passkeys.busy') : t('passkeys.add')}
                </Button>
                {!registration.isSupported && (
                    <p className="text-sm text-muted-foreground">{t('passkeys.unavailable')}</p>
                )}
            </form>
        </section>
    );
}
