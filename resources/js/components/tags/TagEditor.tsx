import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ColorPicker } from '@/components/ui/color-picker';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { TagBadge } from './TagBadge';
import { type Scope, type Tag, tagError } from './tags';
export function TagEditor({
    initial,
    spaces,
    admin,
    personal = true,
    close,
    save,
}: {
    initial: Tag;
    spaces: Scope[];
    admin: boolean;
    personal?: boolean;
    close: () => void;
    save: (tag: Tag) => Promise<void>;
}) {
    const { t: tCommon } = useTranslation('common');

    const [draft, set] = useState(initial);
    const [icons, pick] = useState(false);
    const [busy, setBusy] = useState(false);
    const scopes = spaces.filter((s) => s.role === 'owner' || s.role === 'editor');
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v && !busy) close();
            }}
        >
            <DialogContent className="gap-3 rounded-2xl border border-neutral-300 bg-neutral-100 p-4 ring-0 sm:max-w-sm dark:border-neutral-700 dark:bg-neutral-900">
                <DialogTitle>{draft.id ? tCommon('tags.edit') : tCommon('tags.create')}</DialogTitle>
                <form
                    className="grid gap-4"
                    onSubmit={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (busy || !draft.name.trim()) return;
                        setBusy(true);
                        try {
                            await save({ ...draft, name: draft.name.trim() });
                            close();
                        } catch (err) {
                            tagError(err);
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    <Card className="min-w-0 gap-3 rounded-lg border border-neutral-200 p-3 shadow-none ring-0 dark:border-neutral-700">
                        <div className="flex items-center justify-between gap-3">
                            <IconSelectorDialog
                                title={tCommon('tags.icon')}
                                description={tCommon('tags.pick')}
                                open={icons}
                                onOpenChange={pick}
                                onSelectIcon={(type, icon) => {
                                    set({ ...draft, icon: type === 'emoji' ? `emoji:${icon}` : icon });
                                    pick(false);
                                }}
                                trigger={
                                    <Button
                                        variant="ghost"
                                        type="button"
                                        className="h-auto min-w-0 rounded-full p-0"
                                        title={tCommon('tags.chooseIcon')}
                                    >
                                        <TagBadge
                                            tag={{ ...draft, name: draft.name || tCommon('tags.iconPlaceholder') }}
                                        />
                                    </Button>
                                }
                            />
                            <ColorPicker
                                label={tCommon('tags.color')}
                                value={draft.color}
                                onChange={(color) => set({ ...draft, color: color ?? 'default' })}
                            />
                        </div>
                        <Input
                            aria-label={tCommon('tags.name')}
                            placeholder={tCommon('tags.name')}
                            required
                            maxLength={255}
                            value={draft.name}
                            onChange={(e) => set({ ...draft, name: e.target.value })}
                        />
                        {!draft.id && (scopes.length > 0 || admin) && (
                            <WorkspaceSelect
                                className="w-full min-w-0"
                                label={tCommon('tags.scope')}
                                workspaces={scopes}
                                includePersonal={personal}
                                includeGlobal={admin}
                                value={String(draft.workspace_id ?? draft.scope)}
                                onChange={(val) =>
                                    set({
                                        ...draft,
                                        scope: val === 'personal' || val === 'global' ? val : 'workspace',
                                        workspace_id: Number(val) || null,
                                    })
                                }
                            />
                        )}
                    </Card>
                    <Button disabled={busy || !draft.name.trim()} type="submit">
                        {tCommon('save')}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
