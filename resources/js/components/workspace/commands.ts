import {
    Bell,
    CalendarPlus,
    FileDown,
    FilePlus2,
    FileSymlink,
    Lightbulb,
    Link2,
    ListChecks,
    Presentation,
    Settings,
    Tags,
} from 'lucide-react';

export const commands = [
    {
        code: 'todo',
        title: 'Neue Aufgabe hinzufügen',
        description: 'Eine Aufgabe mit optionalem Zieldatum anlegen.',
        icon: ListChecks,
    },
    {
        code: 'new_page',
        title: 'Neue Seite anlegen',
        description: 'Auf der aktuellen Ebene oder in einem Workspace erstellen.',
        icon: FilePlus2,
    },
    {
        code: 'new_subpage',
        title: 'Neue Unterseite anlegen',
        description: 'Unter der geöffneten Seite erstellen oder eine übergeordnete Seite auswählen.',
        icon: FileSymlink,
    },
    {
        code: 'new_date',
        title: 'Termin anlegen',
        description: 'Datum, Uhrzeit und Kalender auswählen.',
        icon: CalendarPlus,
    },
    {
        code: 'new_idea',
        title: 'Idee anlegen',
        description: 'Einen Gedanken privat als Text oder Audio festhalten.',
        icon: Lightbulb,
    },
    {
        code: 'settings',
        title: 'Einstellungen',
        description: 'Profil, Darstellung und Verbindungen verwalten.',
        icon: Settings,
    },
] as const;

export type CommandCode = (typeof commands)[number]['code'];

export function matchesCommand(title: string, code: string, query: string) {
    const term = query.toLocaleLowerCase('de').trim();
    if (code && commands.some((item) => item.title.toLocaleLowerCase('de') === term))
        return title.toLocaleLowerCase('de') === term;
    const words = term.split(/\s+/);
    const label = title.toLocaleLowerCase('de');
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

export const pageCommands = [
    {
        code: 'add_tag',
        title: 'Tag hinzufügen',
        icon: Tags,
        description: 'Tags für die aktuelle Seite auswählen oder neu anlegen.',
    },
    {
        code: 'presentation',
        title: 'Predigtmodus starten',
        icon: Presentation,
        description: 'Die Seite im Vortragsmodus öffnen.',
    },
    {
        code: 'reminder',
        title: 'Erinnerung setzen',
        icon: Bell,
        description: 'Ein Erinnerungsdatum für diese Seite auswählen.',
    },
    {
        code: 'pdf',
        title: 'Als PDF exportieren',
        icon: FileDown,
        description: 'Den PDF-Export für die aktuelle Seite öffnen.',
    },
    {
        code: 'copy_link',
        title: 'Seitenlink kopieren',
        icon: Link2,
        description: 'Den Link in die Zwischenablage kopieren.',
    },
] as const;
export type PageActions = Partial<Record<(typeof pageCommands)[number]['code'], () => void>>;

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
) {
    const last = recent.flatMap((code) => options.filter((item) => item.value === code));
    const remaining = options.filter((item) => !recent.includes(item.value));
    return [
        { label: 'Zuletzt verwendet', items: last },
        { label: `Aktuelle Seite · ${title}`, items: remaining.filter((item) => item.page) },
        { label: 'Befehle', items: remaining.filter((item) => !item.page) },
    ].filter((group) => group.items.length);
}
