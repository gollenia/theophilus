import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WriteAccessSwitch } from '@/components/workspace/WriteAccessSwitch';
import { shareRequest } from '@/lib/share-request';
import { destroy, index, store, update } from '@/routes/workspaces/members';

type User = { id: number; name: string; email: string };
type Member = User & { role: 'owner' | 'editor' | 'viewer' };

export function ShareWorkspaceDialog({
    workspace,
    open,
    onOpenChange,
}: {
    workspace: WorkspaceSummary;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const [users, setUsers] = useState<User[]>([]);
    const [members, setMembers] = useState<Member[]>([]);
    const [userId, setUserId] = useState('');
    const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
    const [error, setError] = useState<'share.loadFailed' | 'share.saveFailed' | null>(null);
    const [busy, setBusy] = useState(false);
    const load = useCallback(async () => {
        const data = await shareRequest<{ users: User[]; members: Member[] }>(index.url({ workspace: workspace.slug }));
        setUsers(data.users);
        setMembers(data.members);
    }, [workspace.slug]);
    useEffect(() => {
        if (open) {
            setUserId('');
            setError(null);
            void load().catch(() => setError('share.loadFailed'));
        }
    }, [open, load]);
    async function mutate(url: string, method: string, data?: object) {
        setBusy(true);
        setError(null);
        try {
            await shareRequest(url, method, data);
            await load();
            setUserId('');
        } catch {
            setError('share.saveFailed');
        } finally {
            setBusy(false);
        }
    }
    const available = users.filter((user) => !members.some((member) => member.id === user.id));
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('share.title')}</DialogTitle>
                    <DialogDescription>{t('share.hint', { name: workspace.name })}</DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap gap-2">
                    <Select
                        items={Object.fromEntries(
                            available.map((user) => [String(user.id), `${user.name} (${user.email})`]),
                        )}
                        value={userId}
                        onValueChange={(value) => setUserId(value ?? '')}
                    >
                        <SelectTrigger aria-label={t('share.choose')} className="min-w-0 flex-1">
                            <SelectValue placeholder={t('share.choose')} />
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
                        checked={role === 'editor'}
                        onCheckedChange={(checked) => setRole(checked ? 'editor' : 'viewer')}
                        disabled={busy}
                    />
                    <Button
                        disabled={!userId || busy}
                        onClick={() =>
                            void mutate(store.url({ workspace: workspace.slug }), 'POST', {
                                user_id: Number(userId),
                                role,
                            })
                        }
                    >
                        {t('navigation:actions.share')}
                    </Button>
                </div>
                {members.length > 0 && (
                    <div className="grid gap-2 border-t pt-4">
                        <h3 className="text-sm font-medium">{t('share.access')}</h3>
                        {members.map((member) => (
                            <div key={member.id} className="flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm">{member.name}</p>
                                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                                </div>
                                {member.role === 'owner' ? (
                                    <span className="px-2 text-sm text-muted-foreground">{t('share.owner')}</span>
                                ) : (
                                    <>
                                        <WriteAccessSwitch
                                            checked={member.role === 'editor'}
                                            disabled={busy}
                                            recipient={member.name}
                                            onCheckedChange={(checked) =>
                                                void mutate(
                                                    update.url({ workspace: workspace.slug, user: member.id }),
                                                    'PATCH',
                                                    { role: checked ? 'editor' : 'viewer' },
                                                )
                                            }
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            disabled={busy}
                                            aria-label={t('share.remove', { name: member.name })}
                                            onClick={() =>
                                                void mutate(
                                                    destroy.url({ workspace: workspace.slug, user: member.id }),
                                                    'DELETE',
                                                )
                                            }
                                        >
                                            <Trash2 />
                                        </Button>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {t(error)}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}
