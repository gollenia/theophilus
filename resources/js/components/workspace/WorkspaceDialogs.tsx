import { useForm } from '@inertiajs/react';
import { type FormEvent, lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceColorPicker } from '@/components/workspace/WorkspaceColorPicker';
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
    const { t } = useTranslation(['workspace', 'navigation', 'common']);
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
                    <DialogTitle>{t('create.title')}</DialogTitle>
                    <DialogDescription>{t('create.hint')}</DialogDescription>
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
                            {t('create.description')}{' '}
                            <span className="text-muted-foreground">{t('create.optional')}</span>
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
                            {t('create.submit')}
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
    const { t } = useTranslation(['workspace', 'navigation', 'common']);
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
                    <DialogTitle>{t('navigation:actions.collection')}</DialogTitle>
                    <DialogDescription>
                        {parentArticle ? t('collection.parent', { title: parentArticle.title }) : t('collection.hint')}
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <div className="grid gap-2">
                        <Label className="text-sm font-medium" htmlFor="collection-name">
                            {t('name')}
                        </Label>
                        <Input
                            autoFocus
                            id="collection-name"
                            onChange={(event) => form.setData('name', event.target.value)}
                            placeholder={t('collection.example')}
                            value={form.data.name}
                        />
                        {form.errors.name && <p className="text-sm text-destructive">{form.errors.name}</p>}
                    </div>
                    <DialogFooter>
                        <Button disabled={form.processing || !workspace} type="submit">
                            {t('collection.submit')}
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
    const { t } = useTranslation(['workspace', 'navigation', 'common']);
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
                    <DialogTitle>{t('navigation:actions.edit')}</DialogTitle>
                    <DialogDescription>{t('edit.hint')}</DialogDescription>
                </DialogHeader>
                <form className="grid gap-4" onSubmit={submit}>
                    <div className="grid gap-2">
                        <Label className="text-sm font-medium" htmlFor="workspace-name">
                            {t('name')}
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
                            {t('create.description')}{' '}
                            <span className="text-muted-foreground">{t('create.optional')}</span>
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
                            {t('common:save')}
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
    const { t } = useTranslation(['workspace', 'navigation', 'common']);
    const form = useForm({});

    function destroyWorkspace(): void {
        form.delete(workspaceDestroy.url(workspace), { onSuccess: () => onOpenChange(false) });
    }

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('delete.title')}</DialogTitle>
                    <DialogDescription>{t('delete.warning', { name: workspace.name })}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
                        {t('common:cancel')}
                    </Button>
                    <Button disabled={form.processing} onClick={destroyWorkspace} type="button" variant="destructive">
                        {t('delete.submit')}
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
    const { t } = useTranslation(['workspace', 'navigation', 'common']);
    return (
        <>
            <div className="grid gap-2">
                <Label className="text-sm font-medium" htmlFor="workspace-name">
                    {t('name')}
                </Label>
                <Input
                    autoFocus
                    id="workspace-name"
                    onChange={(event) => onNameChange(event.target.value)}
                    placeholder={t('create.example')}
                    value={name}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <div className="grid gap-2">
                <Label className="text-sm font-medium" htmlFor="workspace-icon">
                    {t('edit.icon')}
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
                        {t('common:select')}
                    </Button>
                </div>
                {isEmojiPickerOpen && (
                    <Suspense fallback={<p className="text-sm text-muted-foreground">{t('edit.loading')}</p>}>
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
