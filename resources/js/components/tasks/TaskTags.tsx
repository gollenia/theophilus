import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Input } from '@/components/ui/input';
import { colorStyle } from '@/lib/color-palette';
import type { Tag } from './tasks';
import type { TaskStore } from './useTasks';
export function TaskTags({ selected, set, store }: { selected: Tag[]; set: (value: Tag[]) => void; store: TaskStore }) {
    const [editing, edit] = useState<Tag | null>(null);
    return (
        <section className="grid gap-2">
            <h3 className="font-medium">Tags</h3>
            <div className="flex flex-wrap gap-2">
                {store.tags.map((t) => {
                    const active = selected.some((x) => x.id === t.id);
                    return (
                        <span
                            key={t.id}
                            className={`inline-flex max-w-full items-center rounded-md px-2 py-1 text-xs ${active ? colorStyle(t.color).icon : 'border border-neutral-300'}`}
                        >
                            <button
                                type="button"
                                className="flex min-w-0 items-center gap-1"
                                aria-pressed={active}
                                onClick={() => set(active ? selected.filter((x) => x.id !== t.id) : [...selected, t])}
                            >
                                <span className={`size-2 shrink-0 rounded-full ${colorStyle(t.color).dot}`} />
                                <span className="truncate">{t.name}</span>
                            </button>
                            <button
                                type="button"
                                aria-label={`${t.name} bearbeiten`}
                                className="ml-2"
                                onClick={() => edit(t)}
                            >
                                <Pencil size={12} />
                            </button>
                        </span>
                    );
                })}
                <Button size="sm" variant="ghost" onClick={() => edit({ id: 0, name: '', color: 'blue' })}>
                    <Plus />
                    Neuer Tag
                </Button>
            </div>
            {editing && (
                <form
                    className="grid gap-2"
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (
                            await store.tag(
                                { name: editing.name, color: editing.color },
                                editing.id || undefined,
                                (tag) => set([...selected, tag]),
                            )
                        )
                            edit(null);
                    }}
                >
                    <div className="flex items-center gap-2">
                        <ColorPicker
                            value={editing.color}
                            label="Tagfarbe"
                            onChange={(color) => edit({ ...editing, color: color ?? 'neutral' })}
                        />
                        <Input
                            aria-label="Tagname"
                            required
                            maxLength={255}
                            value={editing.name}
                            onChange={(e) => edit({ ...editing, name: e.target.value })}
                        />
                    </div>
                    <div className="flex gap-2">
                        {editing.id > 0 && (
                            <Button
                                variant="ghost"
                                type="button"
                                aria-label="Tag löschen"
                                onClick={async () => {
                                    if (
                                        window.confirm('Tag aus allen Aufgaben entfernen?') &&
                                        (await store.tag(null, editing.id))
                                    ) {
                                        if (selected.some((t) => t.id === editing.id))
                                            set(selected.filter((t) => t.id !== editing.id));
                                        edit(null);
                                    }
                                }}
                            >
                                <Trash2 />
                            </Button>
                        )}
                        <Button variant="ghost" type="button" onClick={() => edit(null)}>
                            Abbrechen
                        </Button>
                        <Button disabled={!!store.busy} type="submit">
                            Speichern
                        </Button>
                    </div>
                </form>
            )}
        </section>
    );
}
