import { useState } from 'react';
import { TagBadge } from '@/components/tags/TagBadge';
import { TagSelector } from '@/components/tags/TagSelector';
import type { Tag } from './tasks';
import type { TaskStore } from './useTasks';
export function TaskTags({ selected, set, store }: { selected: Tag[]; set: (value: Tag[]) => void; store: TaskStore }) {
    const [open, show] = useState(false);
    return (
        <section className="grid gap-2">
            <h3 className="font-medium">Tags</h3>
            <div className="flex flex-wrap items-center gap-1">
                {selected.map((t) => (
                    <TagBadge key={t.id} tag={t} />
                ))}
                <button
                    type="button"
                    className="rounded-full border px-2 py-1 text-xs hover:bg-accent"
                    onClick={() => show(true)}
                >
                    Tags auswählen
                </button>
            </div>
            {open && (
                <TagSelector
                    selected={selected.map((t) => t.id)}
                    toggle={(t) =>
                        set(
                            selected.some((a) => a.id === t.id)
                                ? selected.filter((a) => a.id !== t.id)
                                : [...selected, t],
                        )
                    }
                    close={() => show(false)}
                    task={{
                        tags: store.tags,
                        create: async (t) => {
                            await store.tag({ name: t.name, color: t.color, icon: t.icon }, undefined, (saved) =>
                                set([...selected, saved]),
                            );
                        },
                    }}
                />
            )}
        </section>
    );
}
