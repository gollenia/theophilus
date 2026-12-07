import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WriteAccessSwitch } from '@/components/workspace/WriteAccessSwitch';
import { shareRequest } from '@/lib/share-request';
import { destroy, index, store, update } from '@/routes/articles/shares';

type Permission = 'view' | 'edit';
type User = { id: number; name: string; email: string };
type Share = { id: number; permission: Permission; recipient: User | null };

export function ShareArticleDialog({
    workspace,
    article,
    open,
    onOpenChange,
}: {
    workspace: WorkspaceSummary;
    article: { id: number; title: string };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [users, setUsers] = useState<User[]>([]);
    const [shares, setShares] = useState<Share[]>([]);
    const [userId, setUserId] = useState('');
    const [permission, setPermission] = useState<Permission>('view');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const params = { workspace: workspace.slug, article: article.id };
    const load = useCallback(async () => {
        const data = await shareRequest<{ users: User[]; shares: Share[] }>(
            index.url({ workspace: workspace.slug, article: article.id }),
        );
        setUsers(data.users);
        setShares(data.shares);
    }, [workspace.slug, article.id]);
    useEffect(() => {
        if (open) {
            setError('');
            setUserId('');
            void load().catch(() => setError('Freigaben konnten nicht geladen werden.'));
        }
    }, [open, load]);
    async function mutate(url: string, method: string, data?: object) {
        setBusy(true);
        setError('');
        try {
            await shareRequest(url, method, data);
            await load();
            setUserId('');
        } catch {
            setError('Die Freigabe konnte nicht gespeichert werden. Bitte versuche es erneut.');
        } finally {
            setBusy(false);
        }
    }
    const available = users.filter((user) => !shares.some((share) => share.recipient?.id === user.id));
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Dokument teilen</DialogTitle>
                    <DialogDescription>
                        Teile „{article.title || 'Unbenannt'}“ direkt mit anderen Nutzern. Unterdokumente werden nicht
                        automatisch geteilt.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap gap-2">
                    <Select value={userId} onValueChange={(value) => setUserId(value ?? '')}>
                        <SelectTrigger aria-label="Nutzer auswählen" className="min-w-0 flex-1">
                            <SelectValue placeholder="Nutzer auswählen" />
                        </SelectTrigger>
                        <SelectContent>
                            {available.map((user) => (
                                <SelectItem key={user.id} value={String(user.id)}>
                                    {user.name} ({user.email})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <WriteAccessSwitch
                        checked={permission === 'edit'}
                        onCheckedChange={(checked) => setPermission(checked ? 'edit' : 'view')}
                        disabled={busy}
                    />
                    <Button
                        disabled={!userId || busy}
                        onClick={() => void mutate(store.url(params), 'POST', { user_id: Number(userId), permission })}
                    >
                        Teilen
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    Bestehende Workspace-Rechte gelten unabhängig von dieser Freigabe.
                </p>
                {shares.length > 0 && (
                    <div className="grid gap-2 border-t pt-4">
                        <h3 className="text-sm font-medium">Zugriff</h3>
                        {shares.map((share) => (
                            <div key={share.id} className="flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm">{share.recipient?.name ?? 'Unbekannter Nutzer'}</p>
                                    <p className="truncate text-xs text-muted-foreground">{share.recipient?.email}</p>
                                </div>
                                <WriteAccessSwitch
                                    checked={share.permission === 'edit'}
                                    recipient={share.recipient?.name ?? 'Nutzer'}
                                    onCheckedChange={(checked) =>
                                        void mutate(update.url({ ...params, articleShare: share.id }), 'PATCH', {
                                            permission: checked ? 'edit' : 'view',
                                        })
                                    }
                                    disabled={busy}
                                />
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={busy}
                                    aria-label={`Freigabe für ${share.recipient?.name ?? 'Nutzer'} entfernen`}
                                    onClick={() =>
                                        void mutate(destroy.url({ ...params, articleShare: share.id }), 'DELETE')
                                    }
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                        ))}
                    </div>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}
