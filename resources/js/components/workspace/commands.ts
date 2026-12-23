import type { TFunction } from 'i18next';
import {
    Bell,
    CalendarPlus,
    FileDown,
    FilePlus2,
    FileSymlink,
    History,
    Lightbulb,
    Link2,
    ListChecks,
    Presentation,
    Settings,
    Tags,
} from 'lucide-react';

import { areas } from './areas.ts';

const navigation = [...areas, { code: 'last_document', icon: History }] as const;
const general = [
    {
        code: 'todo',
        icon: ListChecks,
    },
    {
        code: 'new_page',
        icon: FilePlus2,
    },
    {
        code: 'new_subpage',
        icon: FileSymlink,
    },
    {
        code: 'new_date',
        icon: CalendarPlus,
    },
    {
        code: 'new_idea',
        icon: Lightbulb,
    },
    {
        code: 'settings',
        icon: Settings,
    },
    ...navigation,
] as const;

export type CommandCode = (typeof general)[number]['code'];

export function localizedCommands(t: TFunction<'editor'>) {
    function translate<T extends (typeof general)[number] | (typeof page)[number]>(item: T) {
        return { ...item, title: t(`palette.${item.code}.title`), description: t(`palette.${item.code}.description`) };
    }
    return { commands: general.map(translate), pageCommands: page.map(translate) };
}

export function matchesCommand(title: string, code: string, query: string, commands: readonly { title: string }[]) {
    const term = query.toLowerCase().trim();
    if (code && commands.some((item) => item.title.toLowerCase() === term)) return title.toLowerCase() === term;
    if (code === 'inbox' && term === 'postbox') return true;
    const words = term.split(/\s+/);
    const label = title.toLowerCase();
    return words.every((word) => label.includes(word) || code.includes(word));
}

export function isCommandShortcut(event: KeyboardEvent) {
    return (
        !event.isComposing &&
        !event.altKey &&
        event.shiftKey &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
    );
}

const page = [
    {
        code: 'add_tag',
        icon: Tags,
    },
    {
        code: 'presentation',
        icon: Presentation,
    },
    {
        code: 'reminder',
        icon: Bell,
    },
    {
        code: 'pdf',
        icon: FileDown,
    },
    {
        code: 'copy_link',
        icon: Link2,
    },
] as const;
export type PageActions = Partial<Record<(typeof page)[number]['code'], () => void>>;

export function readRecentCommands(userId: number): string[] {
    try {
        const data: unknown = JSON.parse(localStorage.getItem(`recent-commands:${userId}`) ?? '[]');
        return Array.isArray(data) ? data.filter((item) => typeof item === 'string').slice(0, 2) : [];
    } catch {
        return [];
    }
}

export function rememberCommand(userId: number, code: string) {
    const recent = readRecentCommands(userId).filter((item) => item !== code);
    try {
        localStorage.setItem(`recent-commands:${userId}`, JSON.stringify([code, ...recent].slice(0, 2)));
    } catch {
        // The palette also works when browser storage is disabled.
    }
}

export function commandGroups<T extends { value: string; page?: boolean }>(
    options: T[],
    recent: string[],
    title: string,
    t: TFunction<'editor'>,
) {
    const last = recent.flatMap((code) => options.filter((item) => item.value === code));
    const remaining = options.filter((item) => !recent.includes(item.value));
    const isNavigation = (item: T) => navigation.some(({ code }) => code === item.value);
    return [
        { label: t('recentCommands'), items: last },
        { label: t('pageCommands', { title }), items: remaining.filter((item) => item.page) },
        { label: t('commands'), items: remaining.filter((item) => !item.page && !isNavigation(item)) },
        { label: t('navigationCommands'), items: remaining.filter(isNavigation) },
    ].filter((group) => group.items.length);
}
