import { router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { GoogleCalendarInfo } from './GoogleCalendarContext';

export const localSources = [
    { type: 'article_reminder', label: 'events.articleReminders', color: '#7c3aed' },
    { type: 'task_due', label: 'events.taskDeadlines', color: '#2563eb' },
    { type: 'collection_date', label: 'events.collectionDates', color: '#0f766e' },
] as const;
export type LocalSource = (typeof localSources)[number]['type'];
const localTypes = localSources.map(({ type }) => type);
export const googleSource = (id: string) => `google:${id}`;

function readHidden(key: string) {
    try {
        const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) {
            return new Set<string>(ids.flatMap((id) => (id === 'local' ? localTypes : [id])));
        }
    } catch {
        // Storage may be blocked or malformed.
    }
    return new Set<string>();
}

export function useCalendarSelection(userId: number | null, calendars: GoogleCalendarInfo[], url: string) {
    const key = `calendar:hidden:${userId}`;
    const [saved, setSaved] = useState(() => ({ key, hidden: readHidden(key) }));
    if (saved.key !== key) setSaved({ key, hidden: readHidden(key) });

    return useMemo(() => {
        const { pathname, searchParams } = new URL(url, 'http://localhost');
        const all = searchParams.get('all') === '1';
        const requested = all ? null : searchParams.get('calendar');
        const sources = [...localTypes, ...calendars.map(({ id }) => googleSource(id))];
        // Direct links temporarily override the browser preference.
        const hidden = requested
            ? new Set(sources.filter((id) => id !== googleSource(requested)))
            : all
              ? new Set<string>()
              : saved.hidden;
        const visible = calendars.filter(({ id }) => !hidden.has(googleSource(id)));
        const local = localTypes.filter((type) => !hidden.has(type));
        const count = visible.length + local.length;

        function setVisible(checked: boolean, source?: string) {
            const next = new Set(hidden);
            for (const id of source ? [source] : sources) {
                if (checked) next.delete(id);
                else next.add(id);
            }
            setSaved({ key, hidden: next });
            try {
                localStorage.setItem(key, JSON.stringify([...next]));
            } catch {
                // Keep the current selection usable without storage.
            }
            if (requested || all) {
                for (const param of ['calendar', 'all', 'event']) searchParams.delete(param);
                const query = searchParams.toString();
                router.replace({
                    url: query ? `${pathname}?${query}` : pathname,
                    preserveState: true,
                    preserveScroll: true,
                });
            }
        }

        return { visible, local, hidden, requested, allVisible: count === sources.length, count, setVisible };
    }, [key, saved, calendars, url]);
}
