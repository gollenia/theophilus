import { useForm } from '@inertiajs/react';
import { type FormEvent, useEffect } from 'react';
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
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { destroy as destroyArticle, update as updateArticle } from '@/routes/articles';
import { destroy as destroyCollection, update as updateCollection } from '@/routes/collections';

export function TreeNodeDialogs({
    node,
    isTemplate = false,
    workspace,
    renaming,
    deleting,
    onRenameOpenChange,
    onDeleteOpenChange,
}: {
    node: ArticleTreeItem;
    isTemplate?: boolean;
    workspace: WorkspaceSummary;
    renaming: boolean;
    deleting: boolean;
    onRenameOpenChange: (open: boolean) => void;
    onDeleteOpenChange: (open: boolean) => void;
}) {
    const form = useForm({ title: node.title });
    const deletion = useForm({});
    const resource = { id: node.resource_id };
    useEffect(() => {
        if (renaming) {
            form.setData('title', node.title);
            form.clearErrors();
        }
    }, [renaming, node.title, form.setData, form.clearErrors]);
    function rename(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => (node.type === 'article' ? { title: data.title } : { name: data.title }));
        form.patch(
            node.type === 'article'
                ? updateArticle.url({ workspace, article: resource })
                : updateCollection.url({ workspace, collection: resource }),
            { preserveScroll: true, onSuccess: () => onRenameOpenChange(false) },
        );
    }
    function remove() {
        deletion.delete(
            node.type === 'article'
                ? destroyArticle.url({ workspace, article: resource })
                : destroyCollection.url({ workspace, collection: resource }),
            { preserveScroll: true, onSuccess: () => onDeleteOpenChange(false) },
        );
    }
    return (
        <>
            <Dialog open={renaming} onOpenChange={onRenameOpenChange}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {isTemplate ? 'Vorlage' : node.type === 'article' ? 'Seite' : 'Collection'} umbenennen
                        </DialogTitle>
                        <DialogDescription>Gib einen neuen Namen ein.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={rename} className="grid gap-4">
                        <Input
                            autoFocus
                            aria-label="Name"
                            value={form.data.title}
                            onChange={(event) => form.setData('title', event.target.value)}
                        />
                        {(form.errors.title || (form.errors as Record<string, string>).name) && (
                            <p role="alert" className="text-sm text-destructive">
                                {form.errors.title || (form.errors as Record<string, string>).name}
                            </p>
                        )}
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => onRenameOpenChange(false)}>
                                Abbrechen
                            </Button>
                            <Button type="submit" disabled={form.processing || !form.data.title.trim()}>
                                Umbenennen
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <Dialog open={deleting} onOpenChange={onDeleteOpenChange}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {isTemplate ? 'Vorlage' : node.type === 'article' ? 'Seite' : 'Collection'} löschen?
                        </DialogTitle>
                        <DialogDescription>
                            {isTemplate
                                ? `„${node.title}“ wird gelöscht. Untervorlagen bleiben auf oberster Ebene erhalten.`
                                : node.type === 'article'
                                  ? `„${node.title}“ wird gelöscht. Unterseiten und Collections bleiben auf oberster Ebene erhalten.`
                                  : `„${node.title}“ und alle Properties, Werte und Ansichten werden endgültig gelöscht. Enthaltene Einträge werden gelöscht.`}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deletion.processing}
                            onClick={() => onDeleteOpenChange(false)}
                        >
                            Abbrechen
                        </Button>
                        <Button type="button" variant="destructive" disabled={deletion.processing} onClick={remove}>
                            Löschen
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
