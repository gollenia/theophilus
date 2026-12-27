import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Article, Subtask } from '@/components/tasks/tasks';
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
import { Label } from '@/components/ui/label';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { project } from '@/routes/tasks';
import { projectList } from './list-project';
import { useProjectBlocks } from './project-block-data';

type Props = {
    workspace: WorkspaceSummary;
    pageTitle: string;
    close: () => void;
} & ({ editor: PlateEditor; element: TElement } | { lines: string[]; article: Article });

export function ListProjectDialog(props: Props) {
    const { workspace, pageTitle, close } = props;
    const { t: tEditor } = useTranslation('editor');

    const store = useProjectBlocks();
    const [list] = useState(() => ('editor' in props ? projectList(props.editor, props.element) : null));
    const [snapshot] = useState<Subtask[]>(() =>
        'lines' in props
            ? props.lines.map((title, i) => ({
                  title,
                  id: String(i),
                  completed: false,
                  status: 'pending',
                  progress: 0,
              }))
            : [],
    );
    const [excluded, setExcluded] = useState<string[]>([]);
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
    const exporting = 'lines' in props;
    const subtasks = exporting
        ? snapshot.filter((item) => !excluded.includes(String(item.id)))
        : (list?.subtasks ?? []);
    const count = subtasks.length;
    const error = exporting
        ? count > 100
            ? tEditor('listTooLong')
            : subtasks.some((item) => Array.from(item.title).length > 255)
              ? tEditor('listItemTooLong')
              : null
        : !list?.unchanged()
          ? tEditor('listChanged')
          : list.error
            ? tEditor(list.error)
            : null;
    const disabled =
        !store ||
        store.loading ||
        store.failed ||
        saving ||
        !!error ||
        !count ||
        !title.trim() ||
        Array.from(title).length > 255;
    async function create() {
        if (!store || disabled || (!exporting && !list?.unchanged())) return;
        setSaving(true);
        const ok = await store.create(
            {
                title: title.trim(),
                workspace_id: workspace.id,
                subtasks,
                articles: exporting ? [props.article] : undefined,
            },
            (projectId) => {
                if (exporting) {
                    toast.success(tEditor('projectExported'), {
                        action: {
                            label: tEditor('openExport'),
                            onClick: () => window.location.assign(project.url(projectId)),
                        },
                    });
                } else if (!active.current || !list?.insert(projectId, keepList))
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
                    <DialogTitle>{tEditor(exporting ? 'exportProject' : 'convertListToProject')}</DialogTitle>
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
                    {exporting ? (
                        <div className="grid max-h-[40svh] gap-2 overflow-y-auto">
                            {snapshot.map((item) => {
                                const id = String(item.id);
                                return (
                                    <Label key={id} className="flex items-start gap-2 text-sm">
                                        <Checkbox
                                            disabled={saving}
                                            checked={!excluded.includes(id)}
                                            onCheckedChange={(checked) =>
                                                setExcluded((old) =>
                                                    checked ? old.filter((i) => i !== id) : [...old, id],
                                                )
                                            }
                                        />
                                        <span className="min-w-0 wrap-anywhere">{item.title}</span>
                                    </Label>
                                );
                            })}
                        </div>
                    ) : (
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
                    )}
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
