import { router } from '@inertiajs/react';
import { Upload, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { SettingsRequestError, settingsRequest } from '@/components/workspace/settings-request';
import { useFileUpload } from '@/hooks/use-file-upload';
import { destroy, store } from '@/routes/profile/avatar';
import { type SidebarUser, UserAvatar } from './UserAvatar';

export function ProfileAvatar({ user }: { user: SidebarUser }) {
    const { t } = useTranslation('settings');
    const dialog = useSettingsDialog();
    const [pending, setPending] = useState<'upload' | 'remove'>();
    const [error, setError] = useState<string>();
    const { openFileDialog, getInputProps } = useFileUpload({
        accept: ['image/jpeg', 'image/png', 'image/webp'],
        maxSize: 5 * 1024 * 1024,
        onFileAdded: (file) => void updateAvatar(file),
        onError: (reason) => setError(t(`avatar.${reason}`)),
    });

    async function updateAvatar(file?: File) {
        setError(undefined);
        setPending(file ? 'upload' : 'remove');
        try {
            if (file) {
                const data = new FormData();
                data.set('avatar', file);
                await settingsRequest(store.url(), 'POST', data);
            } else {
                await settingsRequest(destroy.url(), 'DELETE');
            }
            dialog?.refresh();
            router.reload({ only: ['auth'] });
        } catch (exception) {
            const validation = exception instanceof SettingsRequestError && exception.errors.avatar?.[0];
            setError(validation || t(file ? 'avatar.saveFailed' : 'avatar.removeFailed'));
        } finally {
            setPending(undefined);
        }
    }

    return (
        <section className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">{t('avatar.title')}</h2>
            <div className="flex flex-wrap items-center gap-4">
                <UserAvatar user={user} className="size-22" fallback={<UserRound aria-hidden className="size-8" />} />
                <div className="flex min-w-0 flex-[1_1_13rem] flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <input {...getInputProps()} hidden disabled={!!pending} aria-label={t('avatar.select')} />
                        <Button type="button" variant="outline" disabled={!!pending} onClick={openFileDialog}>
                            {pending === 'upload' ? <Spinner /> : <Upload data-icon="inline-start" />}
                            {user.avatar_path ? t('avatar.change') : t('avatar.select')}
                        </Button>
                        {user.avatar_path && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                disabled={!!pending}
                                onClick={() => void updateAvatar()}
                            >
                                {pending === 'remove' && <Spinner />}
                                {t('avatar.remove')}
                            </Button>
                        )}
                    </div>
                    <p className="text-sm text-muted-foreground">{t('avatar.hint')}</p>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}
