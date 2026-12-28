import { Info, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PublicShareSettings } from '@/components/article/PublicShareSettings';
import { ShareByEmail } from '@/components/article/ShareByEmail';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WriteAccessSwitch } from '@/components/workspace/WriteAccessSwitch';
import { shareRequest } from '@/lib/share-request';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { destroy, index, store, update } from '@/routes/articles/shares';

type Permission = 'view' | 'edit';
type User = { id: number; name: string; email: string };
type Share = { showProperties: boolean; id: number; permission: Permission; recipient: User | null };

export function ShareArticleDialog({
    workspace,
    article,
    open,
    onOpenChange,
}: {
    workspace: Pick<WorkspaceSummary, 'slug'>;
    article: { id: number; title: string; icon?: string | null; icon_type?: string | null };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [isEntry, setIsEntry] = useState(false);
    const [showProperties, setShowProperties] = useState(false);
    const [users, setUsers] = useState<User[]>([]);
    const [shares, setShares] = useState<Share[]>([]);
    const [userId, setUserId] = useState('');
    const [permission, setPermission] = useState<Permission>('view');
    const [error, setError] = useState<'' | 'couldNotLoadSharingPermissions' | 'shareSaveFailed'>('');
    const [busy, setBusy] = useState(false);
    const [publicLinkEnabled, setPublicLinkEnabled] = useState(false);
    const params = { workspace: workspace.slug, article: article.id };
    const load = useCallback(async () => {
        const data = await shareRequest<{ isEntry: boolean; users: User[]; shares: Share[] }>(
            index.url({ workspace: workspace.slug, article: article.id }),
        );
        setIsEntry(data.isEntry);
        setUsers(data.users);
        setShares(data.shares);
    }, [workspace.slug, article.id]);
    useEffect(() => {
        if (open) {
            setError('');
            setUserId('');
            setShowProperties(false);
            void load().catch(() => setError('couldNotLoadSharingPermissions'));
        }
    }, [open, load]);
    async function mutate(url: string, method: string, data?: object) {
        setBusy(true);
        setError('');
        try {
            await shareRequest(url, method, data);
            await load();
            setShowProperties(false);
            setUserId('');
        } catch {
            setError('shareSaveFailed');
        } finally {
            setBusy(false);
        }
    }
    const available = users.filter((user) => !shares.some((share) => share.recipient?.id === user.id));
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[calc(100vh-2rem)] gap-0 overflow-y-auto sm:max-w-xl">
                <DialogHeader className="border-b border-neutral-300 pb-5 dark:border-neutral-700">
                    <DialogTitle className="text-lg font-semibold">{tEditor('shareDocument')}</DialogTitle>
                    <DialogDescription className="sr-only">{tEditor('shareDocumentHint')}</DialogDescription>
                    <div className="flex min-w-0 items-center gap-3 pt-3 pr-8">
                        <ArticleIcon
                            article={article}
                            uploadUrl={showArticleIcon.url({ workspace, article })}
                            className="size-5 shrink-0 text-muted-foreground"
                        />
                        <span className="truncate text-base font-semibold">{article.title || tEditor('unnamed')}</span>
                    </div>
                </DialogHeader>
                <section className="space-y-4 py-5">
                    <h3 className="font-semibold">{tEditor('people')}</h3>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            items={Object.fromEntries(
                                available.map((user) => [String(user.id), `${user.name} (${user.email})`]),
                            )}
                            value={userId}
                            onValueChange={(value) => setUserId(value ?? '')}
                        >
                            <SelectTrigger aria-label={tEditor('selectUser')} className="min-w-0 flex-1">
                                <SelectValue placeholder={tEditor('selectUser')} />
                            </SelectTrigger>
                            <SelectContent>
                                {available.map((user) => (
                                    <SelectItem key={user.id} value={String(user.id)}>
                                        {user.name} ({user.email})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            disabled={!userId || busy}
                            onClick={() =>
                                void mutate(store.url(params), 'POST', {
                                    user_id: Number(userId),
                                    permission,
                                    show_properties: showProperties,
                                })
                            }
                        >
                            {tEditor('share')}
                        </Button>
                        <div className="w-full sm:w-auto">
                            <WriteAccessSwitch
                                checked={permission === 'edit'}
                                onCheckedChange={(checked) => setPermission(checked ? 'edit' : 'view')}
                                disabled={busy}
                            />
                        </div>
                    </div>
                    {isEntry && (
                        <>
                            <Label className="flex items-center justify-between gap-2 text-sm">
                                {tEditor('showAllProperties')}
                                <Switch checked={showProperties} disabled={busy} onCheckedChange={setShowProperties} />
                            </Label>
                            <p className="text-xs text-muted-foreground">{tEditor('sharedPropertiesHint')}</p>
                        </>
                    )}
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <Users aria-hidden="true" className="size-5" />
                        </span>
                        <div className="min-w-0">
                            <p className="font-medium">{tEditor('workspaceMembers')}</p>
                            <p className="text-sm text-muted-foreground">{tEditor('basedOnWorkspacePermissions')}</p>
                        </div>
                    </div>
                    {shares.map((share) => (
                        <div key={share.id} className="flex flex-wrap items-center gap-3">
                            <Avatar size="lg">
                                <AvatarFallback>
                                    {(share.recipient?.name ?? '?').trim().slice(0, 1).toLocaleUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">
                                    {share.recipient?.name ?? tEditor('unknownUser')}
                                </p>
                                <p className="truncate text-sm text-muted-foreground">{share.recipient?.email}</p>
                            </div>
                            <WriteAccessSwitch
                                checked={share.permission === 'edit'}
                                recipient={share.recipient?.name ?? tEditor('user')}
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
                                aria-label={tEditor('revoke', { name: share.recipient?.name ?? tEditor('user') })}
                                onClick={() =>
                                    void mutate(destroy.url({ ...params, articleShare: share.id }), 'DELETE')
                                }
                            >
                                <Trash2 />
                            </Button>
                            {isEntry && (
                                <Label className="flex w-full items-center justify-between gap-2 pl-12 text-sm">
                                    {tEditor('showAllProperties')}
                                    <Switch
                                        checked={share.showProperties}
                                        disabled={busy}
                                        onCheckedChange={(checked) =>
                                            void mutate(update.url({ ...params, articleShare: share.id }), 'PATCH', {
                                                permission: share.permission,
                                                show_properties: checked,
                                            })
                                        }
                                    />
                                </Label>
                            )}
                        </div>
                    ))}
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {tEditor(error)}
                        </p>
                    )}
                </section>
                <PublicShareSettings
                    isEntry={isEntry}
                    key={`${workspace.slug}:${article.id}`}
                    workspace={workspace.slug}
                    article={article.id}
                    onShareChange={setPublicLinkEnabled}
                />
                <ShareByEmail
                    key={`${workspace.slug}:${article.id}`}
                    workspace={workspace.slug}
                    article={article.id}
                    publicLinkEnabled={publicLinkEnabled}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-300 pt-5 dark:border-neutral-700">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Info aria-hidden="true" className="size-4 shrink-0" />{' '}
                        {tEditor('subpagesAreNotSharedAutomatically')}
                    </p>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        {tEditor('done')}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
