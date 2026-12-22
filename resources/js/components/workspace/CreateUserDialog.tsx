import { useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/sonner';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { SettingsRequestError, settingsRequest } from '@/components/workspace/settings-request';
import { store } from '@/routes/administration/users';

export function CreateUserDialog() {
    const { t } = useTranslation(['settings', 'navigation', 'common']);
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const dialog = useSettingsDialog();
    const form = useForm({
        name: '',
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        password_confirmation: '',
        is_admin: false,
    });

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen) {
            form.reset();
            form.clearErrors();
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (dialog) {
            setSaving(true);
            void settingsRequest(store.url(), 'POST', form.data)
                .then(() => {
                    handleOpenChange(false);
                    dialog.refresh();
                })
                .catch((error: unknown) => {
                    form.reset('password', 'password_confirmation');
                    if (error instanceof SettingsRequestError && Object.keys(error.errors).length)
                        form.setError(
                            Object.fromEntries(
                                Object.entries(error.errors).map(([field, messages]) => [field, messages[0]]),
                            ),
                        );
                    else toast.error(t('users.createFailed'));
                })
                .finally(() => setSaving(false));
            return;
        }
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => handleOpenChange(false),
            onError: () => form.reset('password', 'password_confirmation'),
        });
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger render={<Button type="button" />}>{t('users.new')}</DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t('users.create')}</DialogTitle>
                    <DialogDescription>{t('users.hint')}</DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    {(
                        [
                            ['name', t('account.display'), 'text'],
                            ['first_name', t('users.first'), 'text'],
                            ['last_name', t('users.last'), 'text'],
                            ['email', t('account.email'), 'email'],
                            ['password', t('users.password'), 'password'],
                            ['password_confirmation', t('users.confirm'), 'password'],
                        ] as const
                    ).map(([field, label, type]) => (
                        <div className="grid gap-2" key={field}>
                            <Label htmlFor={field}>{label}</Label>
                            <Input
                                id={field}
                                type={type}
                                required={field !== 'first_name' && field !== 'last_name'}
                                value={form.data[field]}
                                onChange={(event) => form.setData(field, event.target.value)}
                            />
                            {form.errors[field] && <p className="text-sm text-destructive">{form.errors[field]}</p>}
                        </div>
                    ))}
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_admin}
                            onChange={(event) => form.setData('is_admin', event.target.checked)}
                        />
                        {t('navigation:account.admin')}
                    </label>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                            {t('common:cancel')}
                        </Button>
                        <Button disabled={form.processing || saving} type="submit">
                            {t('users.create')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
