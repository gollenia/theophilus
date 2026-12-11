import { router, useForm } from '@inertiajs/react';
import { type FormEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { destroy, store } from '@/routes/profile/avatar';
import { type SidebarUser, UserAvatar } from './UserAvatar';

export function ProfileAvatar({ user }: { user: SidebarUser }) {
    const form = useForm<{ avatar: File | null }>({ avatar: null });
    const input = useRef<HTMLInputElement>(null);
    const [removing, setRemoving] = useState(false);
    const [removeError, setRemoveError] = useState('');
    const [uploadError, setUploadError] = useState('');
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!form.data.avatar) return;
        setUploadError('');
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
        <Card>
            <CardHeader>
                <CardTitle>Profilbild</CardTitle>
                <CardDescription>JPG, PNG oder WebP, höchstens 5 MB.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-4">
                    <div className="flex items-center gap-4">
                        <UserAvatar user={user} size="lg" />
                        {user.avatar_path && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={removing || form.processing}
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
                    <Button type="submit" variant="outline" disabled={!form.data.avatar || form.processing || removing}>
                        {form.processing ? 'Wird gespeichert …' : 'Profilbild speichern'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
