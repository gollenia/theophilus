import { Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { TaskLinks } from './TaskLinks';
import { TaskSchedule } from './TaskSchedule';
import { TaskTags } from './TaskTags';
import { type Change, type Task, zone } from './tasks';
import type { TaskStore } from './useTasks';

export function TaskDetails({
    existing,
    store,
    workspaces,
    workspace,
    created,
    close,
}: {
    existing?: Task;
    store: TaskStore;
    workspaces: WorkspaceSummary[];
    workspace: number | null;
    created: (id: number) => void;
    close: () => void;
}) {
    const [draft, setDraft] = useState<Task>(() => ({
        id: 0,
        title: '',
        description: null,
        workspace_id: workspace,
        status: 'pending',
        timezone: zone(),
        due_date: null,
        due_time: null,
        recurrence_interval: null,
        recurrence_basis: null,
        recurrence_anchor_date: null,
        reminder_minutes: null,
        subtasks: [],
        tags: [],
        articles: [],
        attachments: [],
    }));
    const task = existing ?? draft;
    const title = useRef<HTMLInputElement>(null);
    const description = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        const field = description.current;
        if (field && field !== document.activeElement) field.value = task.description ?? '';
    }, [task.description]);
    const buffer = useRef<Change>({});
    const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const currentEdit = useRef(store.edit);
    currentEdit.current = store.edit;
    const id = task.id;
    function flush() {
        clearTimeout(timeout.current);
        if (id && Object.keys(buffer.current).length) {
            currentEdit.current(id, buffer.current);
            buffer.current = {};
        }
    }
    useEffect(() => {
        if (!id) title.current?.focus();
        return () => {
            clearTimeout(timeout.current);
            if (id && Object.keys(buffer.current).length) currentEdit.current(id, buffer.current);
        };
    }, [id]);
    function edit(change: Change) {
        if (!id) {
            setDraft((t) => ({ ...t, ...change }));
            return;
        }
        flush();
        currentEdit.current(id, change);
    }
    function text(change: Change) {
        if (!id) {
            edit(change);
            return;
        }
        buffer.current = { ...buffer.current, ...change };
        clearTimeout(timeout.current);
        timeout.current = setTimeout(flush, 450);
    }
    function save() {
        const { id: unused, attachments, ...fields } = draft;
        store.create(
            { ...fields, tags: store.tags.filter((t) => fields.tags.some((selected) => selected.id === t.id)) },
            created,
        );
    }
    return (
        <div className="flex flex-col gap-5 text-sm">
            <Input
                ref={title}
                aria-label="Titel"
                placeholder="Aufgabentitel"
                maxLength={255}
                defaultValue={task.title}
                onChange={(e) => {
                    if (id && !e.target.value.trim()) {
                        delete buffer.current.title;
                        return;
                    }
                    text({ title: e.target.value });
                }}
                onBlur={(e) => {
                    if (id && !e.target.value.trim()) {
                        e.target.value = task.title;
                        delete buffer.current.title;
                    }
                    flush();
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        if (!id && draft.title.trim() && !store.busy) save();
                        else e.currentTarget.blur();
                    }
                }}
            />
            <div className="grid gap-3">
                <div className="flex items-center justify-between gap-2">
                    Workspace
                    <WorkspaceSelect
                        workspaces={workspaces}
                        value={String(task.workspace_id ?? 'general')}
                        includeGeneral
                        className="w-48 min-w-0"
                        onChange={(value) => edit({ workspace_id: value === 'general' ? null : Number(value) })}
                    />
                </div>
                <TaskSchedule task={task} edit={edit} />
            </div>
            <TaskTags store={store} selected={task.tags} set={(tags) => edit({ tags })} />
            <label htmlFor="task-description" className="grid gap-2 font-medium">
                Beschreibung
                <Textarea
                    ref={description}
                    id="task-description"
                    maxLength={20000}
                    placeholder="Notizen hinzufügen …"
                    defaultValue={task.description ?? ''}
                    onChange={(e) => text({ description: e.target.value })}
                    onBlur={flush}
                />
            </label>
            {id ? (
                <TaskLinks task={task} store={store} set={(articles) => edit({ articles })} />
            ) : (
                <p className="text-muted-foreground">
                    Nach dem Erstellen kannst du Seiten verknüpfen und Dateien anhängen.
                </p>
            )}
            {id ? (
                <Button variant="ghost" onClick={() => store.remove(id, close)}>
                    <Trash2 />
                    Aufgabe löschen
                </Button>
            ) : (
                <Button className="sticky bottom-0" disabled={!draft.title.trim() || !!store.busy} onClick={save}>
                    Aufgabe erstellen
                </Button>
            )}
        </div>
    );
}
