import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { projectList } from './list-project';
import { useProjectBlocks } from './project-block-data';

export function ListProjectDialog({
    editor,
    element,
    workspace,
    pageTitle,
    close,
}: {
    editor: PlateEditor;
    element: TElement;
    workspace: WorkspaceSummary;
    pageTitle: string;
    close: () => void;
}) {
    const store = useProjectBlocks();
    const [list] = useState(() => projectList(editor, element));
    const [title, setTitle] = useState(pageTitle);
    const [keepList, setKeepList] = useState(false);
    const [saving, setSaving] = useState(false);
    const active = useRef(false);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const count = list?.subtasks.length ?? 0;
    const error = !list?.unchanged() ? 'Die Liste hat sich geändert. Öffne das Menü erneut.' : list.error;
    const disabled = !store || store.loading || store.failed || saving || !!error || !title.trim();
    async function create() {
        if (!store || !list || disabled || !list.unchanged()) return;
        setSaving(true);
        const ok = await store.create(
            { title: title.trim(), workspace_id: workspace.id, subtasks: list.subtasks },
            (projectId) => {
                if (!active.current || !list.insert(projectId, keepList))
                    toast.info(
                        'Das Projekt wurde erstellt. Die Seite blieb unverändert. Du findest das Projekt unter „Meine Aufgaben“.',
                    );
            },
        );
        if (!active.current) return;
        if (ok) close();
        else setSaving(false);
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving) close();
            }}
        >
            <DialogContent showCloseButton={!saving}>
                <DialogHeader>
                    <DialogTitle>Liste in Projekt umwandeln</DialogTitle>
                    <DialogDescription>
                        Im Workspace „{workspace.name}“ entsteht ein privates Projekt mit{' '}
                        {count === 1 ? 'einer Unteraufgabe' : `${count} Unteraufgaben`}. Nur du siehst die
                        Projektinhalte.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void create();
                    }}
                >
                    <label htmlFor="list-project-title" className="grid gap-2">
                        Projekttitel
                        <Input
                            id="list-project-title"
                            required
                            maxLength={255}
                            disabled={saving}
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            onFocus={(event) => event.target.select()}
                        />
                    </label>
                    <div className="grid gap-2">
                        <label htmlFor="list-project-keep" className="flex items-center gap-2">
                            <Checkbox
                                id="list-project-keep"
                                checked={keepList}
                                disabled={saving}
                                onCheckedChange={setKeepList}
                            />
                            Ursprüngliche Liste behalten
                        </label>
                        <p className="text-sm text-muted-foreground">
                            {keepList
                                ? 'Der Projektblock erscheint unter der Liste. Spätere Änderungen bleiben getrennt.'
                                : 'Der Projektblock ersetzt die ganze Liste. Text und Häkchen werden übernommen, Formatierungen und Einrückungen entfallen.'}
                        </p>
                    </div>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    {store?.failed && (
                        <Button type="button" variant="outline" onClick={store.retry}>
                            Projekte erneut laden
                        </Button>
                    )}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={saving} onClick={close}>
                            Abbrechen
                        </Button>
                        <Button type="submit" disabled={disabled}>
                            {saving ? 'Wird erstellt …' : 'Projekt erstellen'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
