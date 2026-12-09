import { useForm, usePage } from '@inertiajs/react';
import { type FormEvent, lazy, Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PagePicker } from '@/components/workspace/PagePicker';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceColorPicker } from '@/components/workspace/WorkspaceColorPicker';
import { store as articleStore } from '@/routes/articles';
import { store as collectionStore } from '@/routes/collections';
import { destroy as workspaceDestroy, store as workspaceStore, update as workspaceUpdate } from '@/routes/workspaces';

const EmojiSelector = lazy(async () => {
    const module = await import('@/components/iconSelector/EmojiSelector');

    return { default: module.EmojiSelector };
});

interface CreateWorkspaceDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CreateWorkspaceDialog({ open, onOpenChange }: CreateWorkspaceDialogProps) {
    const form = useForm({ name: '', icon: '', description: '', color: null as string | null });
    const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);

    useEffect(() => {
        if (!open) {
            form.reset();
            form.clearErrors();
            setIsEmojiPickerOpen(false);
        }
    }, [open, form.reset, form.clearErrors]);

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        form.post(workspaceStore.url(), { onSuccess: () => onOpenChange(false) });
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Neuen Workspace erstellen</DialogTitle>
                    <DialogDescription>Workspaces bündeln deine Seiten und Dokumente.</DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <WorkspaceFormFields
                        error={form.errors.name}
                        icon={form.data.icon}
                        isEmojiPickerOpen={isEmojiPickerOpen}
                        name={form.data.name}
                        onIconChange={(icon) => form.setData('icon', icon)}
                        onNameChange={(name) => form.setData('name', name)}
                        onToggleEmojiPicker={() => setIsEmojiPickerOpen((isOpen) => !isOpen)}
                    />
                    <div className="grid gap-2">
                        <Label htmlFor="new-workspace-description">
                            Beschreibung <span className="text-muted-foreground">(optional)</span>
                        </Label>
                        <Textarea
                            id="new-workspace-description"
                            maxLength={2000}
                            value={form.data.description}
                            onChange={(event) => form.setData('description', event.target.value)}
                        />
                        {form.errors.description && (
                            <p className="text-sm text-destructive">{form.errors.description}</p>
                        )}
                    </div>
                    <WorkspaceColorPicker
                        value={form.data.color}
                        onChange={(color) => form.setData('color', color)}
                        error={form.errors.color}
                    />
                    <DialogFooter>
                        <Button disabled={form.processing} type="submit">
                            Workspace erstellen
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

interface CreateRootArticleDialogProps {
    workspace?: WorkspaceSummary;
    parentArticle?: { id: number; title: string };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CreateRootArticleDialog({
    parentArticle,
    workspace,
    open,
    onOpenChange,
}: CreateRootArticleDialogProps) {
    const form = useForm({ title: '', parent_id: null as number | null, template_id: null as number | null });
    const templates = (usePage().props.templates ?? []) as { id: number; title: string }[];

    useEffect(() => {
        if (!open) {
            form.reset();
            form.clearErrors();
        }
    }, [open, form.reset, form.clearErrors]);

    useEffect(() => {
        form.setData('parent_id', parentArticle?.id ?? null);
    }, [parentArticle, form.setData]);

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (!workspace) {
            return;
        }

        form.post(articleStore.url(workspace), {
            onSuccess: () => {
                form.setDefaults({ title: '', parent_id: null, template_id: null });
                onOpenChange(false);
            },
        });
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{parentArticle ? 'Neue Unterseite' : 'Neue Seite'}</DialogTitle>
                    <DialogDescription>
                        {parentArticle
                            ? `Die Seite wird unter „${parentArticle.title}“ angelegt.`
                            : `Die Seite wird auf der obersten Ebene von „${workspace?.name}“ angelegt.`}
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <div className="grid gap-2 text-sm font-medium">
                        <Label htmlFor="article-template">Vorlage</Label>
                        <PagePicker
                            id="article-template"
                            label="Vorlage"
                            searchPlaceholder="Vorlagen suchen …"
                            value={form.data.template_id === null ? 'none' : String(form.data.template_id)}
                            options={[
                                { value: 'none', label: 'Leeres Dokument' },
                                ...templates.map((template) => ({
                                    value: String(template.id),
                                    label: template.title || 'Unbenannt',
                                })),
                            ]}
                            onChange={(value) => {
                                const id = value === 'none' ? null : Number(value);
                                const selected = templates.find((item) => item.id === id);
                                form.setData((current) => ({
                                    ...current,
                                    template_id: id,
                                    title: current.title || selected?.title || '',
                                }));
                            }}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label className="text-sm font-medium" htmlFor="article-title">
                            Titel
                        </Label>
                        <Input
                            autoFocus
                            id="article-title"
                            onChange={(event) => form.setData('title', event.target.value)}
                            placeholder="Unbenannte Seite"
                            value={form.data.title}
                        />
                        {form.errors.title && <p className="text-sm text-destructive">{form.errors.title}</p>}
                    </div>
                    <DialogFooter>
                        <Button disabled={form.processing || !workspace} type="submit">
                            Seite erstellen
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

interface CreateCollectionDialogProps {
    parentArticle?: { id: number; title: string };
    workspace?: WorkspaceSummary;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CreateCollectionDialog({ parentArticle, workspace, open, onOpenChange }: CreateCollectionDialogProps) {
    const form = useForm({ name: '', parent_id: null as number | null });

    useEffect(() => {
        if (!open) {
            form.reset();
            form.clearErrors();
        }
    }, [open, form.reset, form.clearErrors]);

    useEffect(() => {
        form.setData('parent_id', parentArticle?.id ?? null);
    }, [parentArticle, form.setData]);

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (workspace) {
            form.post(collectionStore.url(workspace), { onSuccess: () => onOpenChange(false) });
        }
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Neue Collection</DialogTitle>
                    <DialogDescription>
                        {parentArticle
                            ? `Die Collection wird unter „${parentArticle.title}“ angelegt.`
                            : 'Collections organisieren Einträge mit gemeinsamen Properties und Views.'}
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <div className="grid gap-2">
                        <Label className="text-sm font-medium" htmlFor="collection-name">
                            Name
                        </Label>
                        <Input
                            autoFocus
                            id="collection-name"
                            onChange={(event) => form.setData('name', event.target.value)}
                            placeholder="Zum Beispiel: Projekte"
                            value={form.data.name}
                        />
                        {form.errors.name && <p className="text-sm text-destructive">{form.errors.name}</p>}
                    </div>
                    <DialogFooter>
                        <Button disabled={form.processing || !workspace} type="submit">
                            Collection erstellen
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

interface RenameWorkspaceDialogProps {
    workspace: WorkspaceSummary;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function RenameWorkspaceDialog({ workspace, open, onOpenChange }: RenameWorkspaceDialogProps) {
    const form = useForm({
        name: workspace.name,
        description: workspace.description ?? '',
        color: workspace.color ?? (null as string | null),
    });

    useEffect(() => {
        if (open) {
            form.setData({
                name: workspace.name,
                description: workspace.description ?? '',
                color: workspace.color ?? null,
            });
            form.clearErrors();
        }
    }, [workspace, open, form.setData, form.clearErrors]);

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        form.put(workspaceUpdate.url(workspace), { onSuccess: () => onOpenChange(false) });
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Workspace bearbeiten</DialogTitle>
                    <DialogDescription>
                        Ändere den Namen, die Beschreibung und die Farbe dieses Workspaces.
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <div className="grid gap-2">
                        <Label className="text-sm font-medium" htmlFor="workspace-name">
                            Name
                        </Label>
                        <Input
                            autoFocus
                            id="workspace-name"
                            onChange={(event) => form.setData('name', event.target.value)}
                            value={form.data.name}
                        />
                        {form.errors.name && <p className="text-sm text-destructive">{form.errors.name}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="workspace-description">
                            Beschreibung <span className="text-muted-foreground">(optional)</span>
                        </Label>
                        <Textarea
                            id="workspace-description"
                            maxLength={2000}
                            value={form.data.description}
                            onChange={(event) => form.setData('description', event.target.value)}
                        />
                        {form.errors.description && (
                            <p className="text-sm text-destructive">{form.errors.description}</p>
                        )}
                    </div>
                    <WorkspaceColorPicker
                        value={form.data.color}
                        onChange={(color) => form.setData('color', color)}
                        error={form.errors.color}
                    />
                    <DialogFooter>
                        <Button disabled={form.processing} type="submit">
                            Speichern
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

interface DeleteWorkspaceDialogProps {
    workspace: WorkspaceSummary;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function DeleteWorkspaceDialog({ workspace, open, onOpenChange }: DeleteWorkspaceDialogProps) {
    const form = useForm({});

    function destroyWorkspace(): void {
        form.delete(workspaceDestroy.url(workspace), { onSuccess: () => onOpenChange(false) });
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Workspace endgültig löschen?</DialogTitle>
                    <DialogDescription>
                        „{workspace.name}“ und alle enthaltenen Seiten, Dokumente und Daten werden endgültig gelöscht.
                        Diese Aktion kann nicht rückgängig gemacht werden.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
                        Abbrechen
                    </Button>
                    <Button disabled={form.processing} onClick={destroyWorkspace} type="button" variant="destructive">
                        Endgültig löschen
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

interface WorkspaceFormFieldsProps {
    name: string;
    icon: string;
    error?: string;
    isEmojiPickerOpen: boolean;
    onNameChange: (name: string) => void;
    onIconChange: (icon: string) => void;
    onToggleEmojiPicker: () => void;
}

function WorkspaceFormFields({
    error,
    icon,
    isEmojiPickerOpen,
    name,
    onIconChange,
    onNameChange,
    onToggleEmojiPicker,
}: WorkspaceFormFieldsProps) {
    return (
        <>
            <div className="grid gap-2">
                <Label className="text-sm font-medium" htmlFor="workspace-name">
                    Name
                </Label>
                <Input
                    autoFocus
                    id="workspace-name"
                    onChange={(event) => onNameChange(event.target.value)}
                    placeholder="Zum Beispiel: Theologie"
                    value={name}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <div className="grid gap-2">
                <Label className="text-sm font-medium" htmlFor="workspace-icon">
                    Icon
                </Label>
                <div className="flex gap-2">
                    <Input
                        id="workspace-icon"
                        maxLength={16}
                        onChange={(event) => onIconChange(event.target.value)}
                        placeholder="📚"
                        value={icon}
                    />
                    <Button onClick={onToggleEmojiPicker} type="button" variant="outline">
                        Auswählen
                    </Button>
                </div>
                {isEmojiPickerOpen && (
                    <Suspense fallback={<p className="text-sm text-muted-foreground">Emoji-Auswahl wird geladen …</p>}>
                        <EmojiSelector
                            onSelect={(emoji) => {
                                onIconChange(emoji);
                                onToggleEmojiPicker();
                            }}
                        />
                    </Suspense>
                )}
            </div>
        </>
    );
}
