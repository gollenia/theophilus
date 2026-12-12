import { Copy, Globe, LockKeyhole } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { shareRequest } from '@/lib/share-request';
import { destroy, show, store } from '@/routes/articles/public-share';

type PublicShare = { url: string; hasPassword: boolean };

export function PublicShareSettings({
    workspace,
    article,
    onShareChange,
}: {
    workspace: string;
    article: number;
    onShareChange: (enabled: boolean) => void;
}) {
    const [share, setShare] = useState<PublicShare | null>(null);
    const [password, setPassword] = useState('');
    const [creating, setCreating] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        setError('');
        try {
            const result = await shareRequest<{ share: PublicShare | null }>(show.url({ workspace, article }));
            setShare(result.share);
            onShareChange(Boolean(result.share));
            setLoaded(true);
        } catch {
            setError('Linkfreigabe konnte nicht geladen werden.');
        }
    }, [workspace, article, onShareChange]);
    useEffect(() => {
        void load();
    }, [load]);

    async function save() {
        setBusy(true);
        setError('');
        try {
            const result = await shareRequest<{ share: PublicShare }>(store.url({ workspace, article }), 'POST', {
                password: password || null,
            });
            setShare(result.share);
            onShareChange(true);
            setPassword('');
            setCreating(false);
            setChangingPassword(false);
        } catch {
            setError('Linkfreigabe konnte nicht gespeichert werden.');
        } finally {
            setBusy(false);
        }
    }
    async function revoke() {
        setBusy(true);
        setError('');
        try {
            await shareRequest(destroy.url({ workspace, article }), 'DELETE');
            setShare(null);
            onShareChange(false);
            setChangingPassword(false);
            setPassword('');
        } catch {
            setError('Linkfreigabe konnte nicht aufgehoben werden.');
        } finally {
            setBusy(false);
        }
    }
    async function copy() {
        if (!share) return;
        try {
            await navigator.clipboard.writeText(share.url);
            toast.success('Link kopiert');
        } catch {
            setError('Link konnte nicht kopiert werden.');
        }
    }
    function changeEnabled(checked: boolean) {
        if (checked) {
            setCreating(true);
        } else if (share) {
            void revoke();
        } else {
            setCreating(false);
            setPassword('');
        }
    }

    return (
        <section className="space-y-4 border-t border-neutral-300 py-5 dark:border-neutral-700">
            <div className="flex items-center gap-3">
                <Globe aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                    <h3 className="font-medium">Öffentlicher Link</h3>
                    <p className="text-sm text-muted-foreground">
                        {share
                            ? share.hasPassword
                                ? 'Öffentlich mit Passwort'
                                : 'Für alle mit dem Link lesbar'
                            : creating
                              ? 'Noch nicht freigegeben'
                              : loaded
                                ? 'Nicht öffentlich zugänglich'
                                : 'Status wird geladen …'}
                    </p>
                </div>
                <Switch
                    aria-label="Öffentlichen Link freigeben"
                    checked={Boolean(share) || creating}
                    disabled={!loaded || busy}
                    onCheckedChange={changeEnabled}
                />
            </div>
            {share && (
                <div className="space-y-3 pl-0 sm:pl-8">
                    <div className="flex gap-2">
                        <Input value={share.url} readOnly aria-label="Freigabelink" />
                        <Button type="button" variant="outline" onClick={() => void copy()}>
                            <Copy /> Link kopieren
                        </Button>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => setChangingPassword(!changingPassword)}
                    >
                        <LockKeyhole /> {share.hasPassword ? 'Passwort ändern' : 'Passwort hinzufügen'}
                    </Button>
                </div>
            )}
            {(creating || changingPassword) && (
                <div className="space-y-3 pl-0 sm:pl-8">
                    <Input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Passwort (optional)"
                        autoComplete="new-password"
                        aria-label="Passwort für den Freigabelink"
                        maxLength={255}
                    />
                    <p className="text-xs text-muted-foreground">Leer lassen für einen Link ohne Passwort.</p>
                    <div className="flex gap-2">
                        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
                            {share ? 'Passwort speichern' : 'Link freigeben'}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => {
                                setCreating(false);
                                setChangingPassword(false);
                                setPassword('');
                            }}
                        >
                            Abbrechen
                        </Button>
                    </div>
                </div>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {!loaded && error && (
                <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
                    Erneut versuchen
                </Button>
            )}
        </section>
    );
}
