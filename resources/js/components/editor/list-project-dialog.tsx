import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tEditor } = useTranslation('editor');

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
    const error = !list?.unchanged() ? tEditor('listChanged') : list.error ? tEditor(list.error) : null;
    const disabled = !store || store.loading || store.failed || saving || !!error || !title.trim();
    async function create() {
        if (!store || !list || disabled || !list.unchanged()) return;
        setSaving(true);
        const ok = await store.create(
            { title: title.trim(), workspace_id: workspace.id, subtasks: list.subtasks },
            (projectId) => {
                if (!active.current || !list.insert(projectId, keepList))
                    toast.info(tEditor('projectCreatedPageUnchanged'));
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
                    <DialogTitle>{tEditor('convertListToProject')}</DialogTitle>
                    <DialogDescription>{tEditor('projectIntro', { name: workspace.name, count })}</DialogDescription>
                </DialogHeader>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void create();
                    }}
                >
                    <label htmlFor="list-project-title" className="grid gap-2">
                        {tEditor('projectTitle')}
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
                            {tEditor('keepOriginalList')}
                        </label>
                        <p className="text-sm text-muted-foreground">
                            {keepList ? tEditor('insertBelowList') : tEditor('replaceList')}
                        </p>
                    </div>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    {store?.failed && (
                        <Button type="button" variant="outline" onClick={store.retry}>
                            {tEditor('reloadProjects')}
                        </Button>
                    )}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={saving} onClick={close}>
                            {tEditor('cancel')}
                        </Button>
                        <Button type="submit" disabled={disabled}>
                            {saving ? tEditor('creating') : tEditor('createProject')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
