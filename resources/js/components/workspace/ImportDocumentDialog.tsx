import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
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
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { importMethod as importArticle } from '@/routes/articles';

export function ImportDocumentDialog({
    parent,
    workspace,
    onClose,
}: {
    parent: ArticleTreeItem;
    workspace: WorkspaceSummary;
    onClose: () => void;
}) {
    const form = useForm<{ parent_id: number; file: File | null }>({ parent_id: parent.id, file: null });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!form.data.file || form.processing) return;
        form.post(importArticle.url(workspace), { onSuccess: onClose });
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Dokument importieren</DialogTitle>
                    <DialogDescription>
                        {parent.type === 'collection'
                            ? `Die Datei wird als neuer Eintrag in „${parent.title}“ angelegt.`
                            : `Die Datei wird unter „${parent.title}“ als neues Dokument angelegt.`}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="import-document-file">Datei</Label>
                        <Input
                            id="import-document-file"
                            type="file"
                            accept=".md,.txt,text/markdown,text/plain"
                            disabled={form.processing}
                            onChange={(event) => form.setData('file', event.target.files?.[0] ?? null)}
                        />
                        <p className="text-xs text-muted-foreground">
                            Markdown oder Textdatei, maximal 2 MB. HTML und eingebettete Bilder werden noch nicht
                            unterstützt.
                        </p>
                        {form.errors.file && (
                            <p role="alert" className="text-sm text-destructive">
                                {form.errors.file}
                            </p>
                        )}
                        {form.errors.parent_id && (
                            <p role="alert" className="text-sm text-destructive">
                                {form.errors.parent_id}
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={!form.data.file || form.processing}>
                            {form.processing ? 'Wird importiert …' : 'Importieren'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
