import { Copy, Globe, LockKeyhole } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { shareRequest } from '@/lib/share-request';
import { destroy, show, store } from '@/routes/articles/public-share';

type PublicShare = { url: string; showProperties: boolean; hasPassword: boolean };

export function PublicShareSettings({
    workspace,
    article,
    isEntry,
    onShareChange,
}: {
    workspace: string;
    article: number;
    isEntry: boolean;
    onShareChange: (enabled: boolean) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [share, setShare] = useState<PublicShare | null>(null);
    const [showProperties, setShowProperties] = useState(false);
    const [password, setPassword] = useState('');
    const [creating, setCreating] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<
        | ''
        | 'couldNotCopyTheLink'
        | 'couldNotDisableThePublicLink'
        | 'couldNotLoadSharingSettings'
        | 'couldNotSaveSharingSettings'
    >('');
    const load = useCallback(async () => {
        setError('');
        try {
            const result = await shareRequest<{ share: PublicShare | null }>(show.url({ workspace, article }));
            setShare(result.share);
            onShareChange(Boolean(result.share));
            setLoaded(true);
        } catch {
            setError('couldNotLoadSharingSettings');
        }
    }, [workspace, article, onShareChange]);
    useEffect(() => {
        void load();
    }, [load]);

    async function save(visibility?: boolean) {
        setBusy(true);
        setError('');
        try {
            const result = await shareRequest<{ share: PublicShare }>(store.url({ workspace, article }), 'POST', {
                ...(visibility === undefined ? { password: password || null } : {}),
                ...(creating || visibility !== undefined ? { show_properties: visibility ?? showProperties } : {}),
            });
            setShare(result.share);
            onShareChange(true);
            setPassword('');
            setCreating(false);
            setChangingPassword(false);
        } catch {
            setError('couldNotSaveSharingSettings');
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
            setError('couldNotDisableThePublicLink');
        } finally {
            setBusy(false);
        }
    }
    async function copy() {
        if (!share) return;
        try {
            await navigator.clipboard.writeText(share.url);
            toast.success(tEditor('linkCopied'));
        } catch {
            setError('couldNotCopyTheLink');
        }
    }
    function changeEnabled(checked: boolean) {
        if (checked) {
            setShowProperties(false);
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
                    <h3 className="font-medium">{tEditor('publicLink')}</h3>
                    <p className="text-sm text-muted-foreground">
                        {share
                            ? share.hasPassword
                                ? tEditor('passwordProtectedPublicLink')
                                : tEditor('anyoneWithTheLinkCanRead')
                            : creating
                              ? tEditor('notSharedYet')
                              : loaded
                                ? tEditor('notPubliclyAccessible')
                                : tEditor('loadingStatus')}
                    </p>
                </div>
                <Switch
                    aria-label={tEditor('enablePublicLink')}
                    checked={Boolean(share) || creating}
                    disabled={!loaded || busy}
                    onCheckedChange={changeEnabled}
                />
            </div>
            {isEntry && (creating || share) && (
                <Label className="flex items-center justify-between gap-2 text-sm sm:pl-8">
                    {tEditor('showAllProperties')}
                    <Switch
                        checked={share?.showProperties ?? showProperties}
                        disabled={busy || changingPassword}
                        onCheckedChange={(checked) => (share ? void save(checked) : setShowProperties(checked))}
                    />
                </Label>
            )}
            {share && (
                <div className="space-y-3 pl-0 sm:pl-8">
                    <div className="flex gap-2">
                        <Input value={share.url} readOnly aria-label={tEditor('sharingLink')} />
                        <Button type="button" variant="outline" onClick={() => void copy()}>
                            <Copy /> {tEditor('copyLink')}
                        </Button>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => setChangingPassword(!changingPassword)}
                    >
                        <LockKeyhole /> {share.hasPassword ? tEditor('changePassword') : tEditor('addPassword')}
                    </Button>
                </div>
            )}
            {(creating || changingPassword) && (
                <div className="space-y-3 pl-0 sm:pl-8">
                    <Input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={tEditor('passwordOptional')}
                        autoComplete="new-password"
                        aria-label={tEditor('passwordForTheSharingLink')}
                        maxLength={255}
                    />
                    <p className="text-xs text-muted-foreground">{tEditor('leaveBlankForALinkWithout')}</p>
                    <div className="flex gap-2">
                        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
                            {share ? tEditor('savePassword') : tEditor('shareLink')}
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
                            {tEditor('cancel')}
                        </Button>
                    </div>
                </div>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {tEditor(error)}
                </p>
            )}
            {!loaded && error && (
                <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
                    {tEditor('tryAgain')}
                </Button>
            )}
        </section>
    );
}
