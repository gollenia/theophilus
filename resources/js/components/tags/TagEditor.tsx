import { useState } from 'react';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
            <DialogContent className="sm:max-w-sm">
                <DialogTitle>{draft.id ? 'Tag bearbeiten' : 'Tag erstellen'}</DialogTitle>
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
                    <div className="flex items-center gap-3">
                        <IconSelectorDialog
                            title="Tag-Icon"
                            description="Wähle ein Symbol."
                            open={icons}
                            onOpenChange={pick}
                            onSelectIcon={(type, icon) => {
                                set({ ...draft, icon: type === 'emoji' ? `emoji:${icon}` : icon });
                                pick(false);
                            }}
                            trigger={
                                <button type="button" className="min-w-0" title="Icon auswählen">
                                    <TagBadge tag={{ ...draft, name: draft.name || 'Icon wählen' }} />
                                </button>
                            }
                        />
                        <ColorPicker
                            label="Tagfarbe"
                            value={draft.color}
                            onChange={(color) => set({ ...draft, color: color ?? 'default' })}
                        />
                    </div>
                    <Input
                        aria-label="Tagname"
                        placeholder="Tagname"
                        required
                        maxLength={255}
                        value={draft.name}
                        onChange={(e) => set({ ...draft, name: e.target.value })}
                    />
                    {!draft.id && (scopes.length > 0 || admin) && (
                        <select
                            className="rounded-md border bg-background p-2 text-sm"
                            aria-label="Gültigkeitsbereich"
                            value={draft.workspace_id ?? draft.scope}
                            onChange={(e) => {
                                const val = e.target.value;
                                set({
                                    ...draft,
                                    scope: val === 'personal' || val === 'global' ? val : 'workspace',
                                    workspace_id: Number(val) || null,
                                });
                            }}
                        >
                            {personal && <option value="personal">Persönlich</option>}
                            {scopes.map((s) => (
                                <option key={s.id} value={s.id}>
                                    Workspace · {s.name}
                                </option>
                            ))}
                            {admin && <option value="global">Global</option>}
                        </select>
                    )}
                    <Button disabled={busy || !draft.name.trim()} type="submit">
                        Speichern
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
