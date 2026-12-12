import { router, useForm } from '@inertiajs/react';
import { type FormEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { settingsRequest } from '@/components/workspace/settings-request';
import { destroy, store } from '@/routes/profile/avatar';
import { type SidebarUser, UserAvatar } from './UserAvatar';

export function ProfileAvatar({ user }: { user: SidebarUser }) {
    const dialog = useSettingsDialog();
    const form = useForm<{ avatar: File | null }>({ avatar: null });
    const input = useRef<HTMLInputElement>(null);
    const [removing, setRemoving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [removeError, setRemoveError] = useState('');
    const [uploadError, setUploadError] = useState('');
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!form.data.avatar) return;
        setUploadError('');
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
                .catch(() => setUploadError('Das Profilbild konnte nicht gespeichert werden.'))
                .finally(() => setUploading(false));
            return;
        }
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                if (input.current) input.current.value = '';
            },
            onHttpException: () => setUploadError('Das Profilbild konnte nicht gespeichert werden.'),
            onNetworkError: () => setUploadError('Das Profilbild konnte nicht gespeichert werden.'),
        });
    }
    function remove() {
        setRemoveError('');
        if (dialog) {
            setRemoving(true);
            void settingsRequest(destroy.url(), 'DELETE')
                .then(() => {
                    dialog.refresh();
                    router.reload({ only: ['auth'] });
                })
                .catch(() => setRemoveError('Das Profilbild konnte nicht entfernt werden.'))
                .finally(() => setRemoving(false));
            return;
        }
        router.delete(destroy.url(), {
            preserveScroll: true,
            onStart: () => setRemoving(true),
            onFinish: () => setRemoving(false),
            onError: () => setRemoveError('Das Profilbild konnte nicht entfernt werden.'),
            onHttpException: () => setRemoveError('Das Profilbild konnte nicht entfernt werden.'),
            onNetworkError: () => setRemoveError('Das Profilbild konnte nicht entfernt werden.'),
        });
    }
    return (
        <section className="grid gap-4">
            <div className="grid gap-1">
                <h2 className="font-semibold">Profilbild</h2>
                <p className="text-sm text-muted-foreground">JPG, PNG oder WebP, höchstens 5 MB.</p>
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
                                Bild entfernen
                            </Button>
                        )}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="profile-avatar">Bild auswählen</Label>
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
                            {removeError}
                        </p>
                    )}
                    {uploadError && (
                        <p role="alert" className="text-sm text-destructive">
                            {uploadError}
                        </p>
                    )}
                    <Button
                        type="submit"
                        variant="outline"
                        disabled={!form.data.avatar || form.processing || uploading || removing}
                    >
                        {form.processing || uploading ? 'Wird gespeichert …' : 'Profilbild speichern'}
                    </Button>
                </form>
            </div>
        </section>
    );
}
