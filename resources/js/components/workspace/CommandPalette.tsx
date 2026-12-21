import { router, usePage } from '@inertiajs/react';
import { FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { Command, CommandDialog, CommandInput } from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { toast } from '@/components/ui/sonner';
import { request } from '@/lib/json-request';
import { store as storeArticle } from '@/routes/articles';
import { page as ideasPage, parents, store as storeIdea } from '@/routes/ideas';
import { page as tasksPage } from '@/routes/tasks';
import { CommandResults, type Option } from './CommandResults';
import {
    type CommandCode,
    commandGroups,
    commands,
    matchesCommand,
    type PageActions,
    pageCommands,
    readRecentCommands,
    rememberCommand,
} from './commands';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

type Membership = WorkspaceSummary & { pivot?: { role: WorkspaceSummary['role'] } };

export function CommandPalette({
    close,
    settings,
    createPage,
    pageActions,
    pageTitle,
    parent,
    workspace,
    workspaces,
}: {
    close: () => void;
    settings: () => void;
    createPage: () => void;
    pageActions: PageActions;
    pageTitle: string;
    parent?: { id: number };
    workspace?: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
}) {
    const { openCreate } = useGoogleCalendar();
    const { props, component, url } = usePage<{
        auth: { user: { id: number } };
        ownedWorkspaces?: WorkspaceSummary[];
        sharedWorkspaces?: Membership[];
    }>();
    const userId = props.auth.user.id;
    const [recent] = useState(() => readRecentCommands(userId));
    const [step, setStep] = useState<'commands' | 'page' | 'subpage'>('commands');
    const [destination, setDestination] = useState<WorkspaceSummary>();
    const [pages, setPages] = useState<{ id: number; title: string }[]>([]);
    const [message, setMessage] = useState('');
    const choosing = step !== 'commands';
    const [query, setQuery] = useState('');
    const [pending, setPending] = useState(false);
    const writable = [
        ...(props.ownedWorkspaces ?? []),
        ...(props.sharedWorkspaces ?? []).filter((w) => (w.role ?? w.pivot?.role) === 'editor'),
    ];
    const destinations = writable.map((w) => workspaces.find((item) => item.id === w.id) ?? w);
    const current =
        workspace &&
        (workspace.role === 'owner' ||
            workspace.role === 'editor' ||
            writable.some((item) => item.id === workspace.id));

    const actions: Record<CommandCode, () => void> = {
        todo: () => {
            close();
            if (component === 'tasks/index') {
                const params = new URLSearchParams(url.split('?')[1]);
                params.set('task', 'new');
                router.push({ url: `${tasksPage.url()}?${params}`, preserveState: true, preserveScroll: true });
            } else
                router.visit(
                    tasksPage({ query: { task: 'new', workspace: workspace?.role ? workspace.id : undefined } }),
                );
        },
        new_page: () => {
            if (current) {
                rememberCommand(userId, 'new_page');
                close();
                createPage();
                return;
            }
            setQuery('');
            setStep('page');
        },
        new_subpage: () => {
            if (current && parent) {
                createIn(workspace, parent.id);
                return;
            }
            setQuery('');
            setStep('subpage');
            if (current) setDestination(workspace);
        },
        new_date: () => {
            close();
            openCreate();
        },
        new_idea: async () => {
            setPending(true);
            try {
                const idea = await request<{ id: string }>(storeIdea());
                rememberCommand(userId, 'new_idea');
                close();
                router.visit(ideasPage({ query: { idea: idea.id } }));
            } catch {
                setPending(false);
                toast.error('Die Idee konnte nicht angelegt werden.');
            }
        },
        settings: () => {
            close();
            settings();
        },
    };

    function createIn(target: WorkspaceSummary, parentId: number | null) {
        rememberCommand(userId, parentId === null ? 'new_page' : 'new_subpage');
        close();
        router.post(
            storeArticle.url(target),
            { parent_id: parentId },
            { onError: () => toast.error('Die Seite konnte nicht erstellt werden.') },
        );
    }

    useEffect(() => {
        if (!destination) return;
        const controller = new AbortController();
        setMessage('Seiten werden geladen …');
        request<typeof pages>(parents(destination.id), undefined, controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return;
                setPages(result);
                setMessage(result.length ? '' : 'In diesem Workspace gibt es noch keine Seiten.');
            })
            .catch(() => {
                if (!controller.signal.aborted) setMessage('Seiten konnten nicht geladen werden.');
            });
        return () => controller.abort();
    }, [destination]);

    let options: Option[];
    if (destination) {
        options = pages.map((item) => ({
            value: String(item.id),
            title: item.title || 'Ohne Titel',
            icon: <FileText />,
            run: () => createIn(destination, item.id),
        }));
    } else if (choosing) {
        options = destinations.map((item) => ({
            value: String(item.id),
            title: item.name,
            icon: <WorkspaceIcon workspace={item} />,
            run: () => {
                if (step === 'page') createIn(item, null);
                else {
                    setQuery('');
                    setDestination(item);
                }
            },
        }));
    } else {
        options = commands.map(({ code, title, description, icon: Icon }) => ({
            value: code,
            title,
            description,
            icon: <Icon aria-hidden="true" className="size-5 text-muted-foreground" />,
            run: () => {
                if (code !== 'new_page' && code !== 'new_subpage' && code !== 'new_idea') rememberCommand(userId, code);
                actions[code]();
            },
        }));
        for (const { code, title, description, icon: Icon } of pageCommands) {
            const action = pageActions[code];
            if (action)
                options.push({
                    value: code,
                    page: true,
                    title,
                    description,
                    icon: <Icon aria-hidden="true" className="size-5 text-muted-foreground" />,
                    run: () => {
                        rememberCommand(userId, code);
                        close();
                        action();
                    },
                });
        }
    }
    const groups =
        choosing || query.trim()
            ? [
                  {
                      label: '',
                      items: options.filter((item) => matchesCommand(item.title, choosing ? '' : item.value, query)),
                  },
              ]
            : commandGroups(options, recent, pageTitle);
    const selecting = step === 'page' || !choosing || !!destination;
    return (
        <CommandDialog
            open
            onOpenChange={(open) => {
                if (!open) close();
            }}
            title="Befehlspalette"
            description="Befehl suchen und mit Enter ausführen."
            className="top-[8svh] gap-0 sm:top-[12svh] sm:max-w-2xl"
        >
            <Command
                key={destination ? 'parents' : step}
                shouldFilter={false}
                loop
                label="Befehlspalette"
                onKeyDown={(event) => {
                    if (event.key === 'Tab' && !event.shiftKey) {
                        const title = event.currentTarget.querySelector(
                            '[cmdk-item][aria-selected="true"] [data-title]',
                        )?.textContent;
                        if (title) {
                            event.preventDefault();
                            setQuery(title);
                        }
                    }
                    if (choosing && event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        setQuery('');
                        if (!destination || current) setStep('commands');
                        setDestination(undefined);
                        setPages([]);
                        setMessage('');
                    }
                }}
            >
                <div className="mx-3 flex items-center gap-2 border-b border-neutral-300 py-2 dark:border-neutral-700 [&_[data-slot=command-input-wrapper]]:flex-1 [&_[data-slot=input-group]]:border-0 [&_[data-slot=input-group]]:bg-transparent">
                    <CommandInput
                        autoFocus
                        value={query}
                        onValueChange={setQuery}
                        placeholder={
                            destination
                                ? 'Übergeordnete Seite auswählen …'
                                : choosing
                                  ? 'Workspace für die neue Seite auswählen …'
                                  : 'Befehl eingeben …'
                        }
                    />
                    <button
                        type="button"
                        className="p-1 text-xs text-muted-foreground hover:text-foreground"
                        aria-label="Befehlspalette schließen"
                        onClick={close}
                    >
                        ESC
                    </button>
                </div>
                <CommandResults
                    groups={groups}
                    pending={pending}
                    empty={
                        destination
                            ? message || 'Keine Treffer.'
                            : choosing && !destinations.length
                              ? 'Für eine neue Seite brauchst du einen Workspace mit Schreibzugriff.'
                              : 'Keine Treffer.'
                    }
                />
                <div className="hidden items-center gap-2 border-t border-neutral-300 px-3 py-2 text-xs text-muted-foreground sm:flex dark:border-neutral-700">
                    <Kbd>↑ ↓</Kbd> Auswählen <Kbd>Tab</Kbd> Ergänzen <Kbd>Enter</Kbd>{' '}
                    {!selecting ? 'Weiter' : choosing ? 'Erstellen' : 'Ausführen'} <Kbd className="ml-auto">Esc</Kbd>{' '}
                    {choosing ? 'Zurück' : 'Schließen'}
                </div>
            </Command>
        </CommandDialog>
    );
}
