import { router, useForm } from '@inertiajs/react';
import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { settingsRequest } from '@/components/workspace/settings-request';
import { destroy, store } from '@/routes/profile/avatar';
import { type SidebarUser, UserAvatar } from './UserAvatar';

export function ProfileAvatar({ user }: { user: SidebarUser }) {
    const { t } = useTranslation(['settings', 'common']);
    const dialog = useSettingsDialog();
    const form = useForm<{ avatar: File | null }>({ avatar: null });
    const input = useRef<HTMLInputElement>(null);
    const [removing, setRemoving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [removeError, setRemoveError] = useState(false);
    const [uploadError, setUploadError] = useState(false);
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!form.data.avatar) return;
        setUploadError(false);
        if (dialog) {
            setUploading(true);
            const data = new FormData();
            data.set('avatar', form.data.avatar);
            void settingsRequest(store.url(), 'POST', data)
                .then(() => {
                    form.reset();
                    if (input.current) input.current.value = '';
                    dialog.refresh();
                    router.reload({ only: ['auth'] });
                })
                .catch(() => setUploadError(true))
                .finally(() => setUploading(false));
            return;
        }
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                if (input.current) input.current.value = '';
            },
            onHttpException: () => setUploadError(true),
            onNetworkError: () => setUploadError(true),
        });
    }
    function remove() {
        setRemoveError(false);
        if (dialog) {
            setRemoving(true);
            void settingsRequest(destroy.url(), 'DELETE')
                .then(() => {
                    dialog.refresh();
                    router.reload({ only: ['auth'] });
                })
                .catch(() => setRemoveError(true))
                .finally(() => setRemoving(false));
            return;
        }
        router.delete(destroy.url(), {
            preserveScroll: true,
            onStart: () => setRemoving(true),
            onFinish: () => setRemoving(false),
            onError: () => setRemoveError(true),
            onHttpException: () => setRemoveError(true),
            onNetworkError: () => setRemoveError(true),
        });
    }
    return (
        <section className="grid gap-4">
            <div className="grid gap-1">
                <h2 className="font-semibold">{t('avatar.title')}</h2>
                <p className="text-sm text-muted-foreground">{t('avatar.hint')}</p>
            </div>
            <div>
                <form onSubmit={submit} className="space-y-4">
                    <div className="flex items-center gap-4">
                        <UserAvatar user={user} size="lg" />
                        {user.avatar_path && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={removing || uploading || form.processing}
                                onClick={remove}
                            >
                                {t('avatar.remove')}
                            </Button>
                        )}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="profile-avatar">{t('avatar.select')}</Label>
                        <Input
                            ref={input}
                            id="profile-avatar"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(event) => form.setData('avatar', event.target.files?.[0] ?? null)}
                        />
                        {form.errors.avatar && (
                            <p role="alert" className="text-sm text-destructive">
                                {form.errors.avatar}
                            </p>
                        )}
                    </div>
                    {removeError && (
                        <p role="alert" className="text-sm text-destructive">
                            {t('avatar.removeFailed')}
                        </p>
                    )}
                    {uploadError && (
                        <p role="alert" className="text-sm text-destructive">
                            {t('avatar.saveFailed')}
                        </p>
                    )}
                    <Button
                        type="submit"
                        variant="outline"
                        disabled={!form.data.avatar || form.processing || uploading || removing}
                    >
                        {form.processing || uploading ? t('common:saving') : t('avatar.save')}
                    </Button>
                </form>
            </div>
        </section>
    );
}
