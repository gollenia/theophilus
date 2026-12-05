import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut, Moon, PanelRight, Settings, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { logout } from '@/routes';
import { show as showArticle } from '@/routes/articles';
import { show as showCollection } from '@/routes/collections';
import { edit as profileEdit } from '@/routes/profile';
import { show as workspaceShow } from '@/routes/workspaces';

interface WorkspaceTopbarProps {
    articleTitle?: string;
    navigationPath: ArticleTreeItem[];
    isCollectionPage: boolean;
    onToggleInspector?: () => void;
    inspectorOpen?: boolean;
    workspace?: WorkspaceSummary;
}

interface AuthUser {
    name: string;
    email: string;
    is_admin: boolean;
}

type PageProps = {
    auth: {
        user: AuthUser;
    };
    workspace?: WorkspaceSummary;
};

export function WorkspaceTopbar({
    articleTitle,
    workspace,
    navigationPath,
    isCollectionPage,
    onToggleInspector,
    inspectorOpen,
}: WorkspaceTopbarProps) {
    const {
        component,
        props: { auth, workspace: currentWorkspace },
    } = usePage<PageProps>();
    const [darkMode, setDarkMode] = useState(
        () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    );
    const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(() => {
        try {
            const stored = window.localStorage.getItem('theme');
            return stored === 'dark' || stored === 'system' ? stored : 'light';
        } catch {
            return 'light';
        }
    });
    useEffect(() => {
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        function applyTheme(mode: 'light' | 'dark' | 'system') {
            const dark = mode === 'dark' || (mode === 'system' && media.matches);
            document.documentElement.classList.toggle('dark', dark);
            setDarkMode(dark);
        }
        function syncSystem() {
            if (theme === 'system') applyTheme('system');
        }
        function syncTheme(event: StorageEvent) {
            if (event.key !== 'theme') return;
            const mode = event.newValue === 'dark' || event.newValue === 'system' ? event.newValue : 'light';
            setTheme(mode);
            applyTheme(mode);
        }
        applyTheme(theme);
        media.addEventListener('change', syncSystem);
        window.addEventListener('storage', syncTheme);
        return () => {
            media.removeEventListener('change', syncSystem);
            window.removeEventListener('storage', syncTheme);
        };
    }, [theme]);
    const changeTheme = useCallback((mode: 'light' | 'dark' | 'system') => {
        const dark =
            mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        setTheme(mode);
        setDarkMode(dark);
        document.documentElement.classList.toggle('dark', dark);
        try {
            window.localStorage.setItem('theme', mode);
        } catch {
            // The theme still applies for the current page if storage is unavailable.
        }
    }, []);
    useEffect(() => {
        function toggleDarkMode(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'd')) return;
            event.preventDefault();
            changeTheme(darkMode ? 'light' : 'dark');
        }
        window.addEventListener('keydown', toggleDarkMode);
        return () => window.removeEventListener('keydown', toggleDarkMode);
    }, [changeTheme, darkMode]);
    const initials = auth.user.name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    return (
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
                {workspace && (
                    <Link
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        href={workspaceShow(workspace)}
                    >
                        {workspace.name}
                    </Link>
                )}
                {workspace &&
                    navigationPath.map((node, index) => {
                        const current =
                            index === navigationPath.length - 1 && (node.type === 'article' || isCollectionPage);
                        return (
                            <span key={`${node.type}-${node.resource_id}`} className="flex min-w-0 items-center gap-1">
                                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                                {current ? (
                                    <span aria-current="page" className="truncate font-medium">
                                        {articleTitle || node.title || 'Unbenannt'}
                                    </span>
                                ) : (
                                    <Link
                                        className="truncate text-muted-foreground hover:text-foreground"
                                        only={
                                            node.type === 'article'
                                                ? articleNavigationProps(component, currentWorkspace?.id, workspace.id)
                                                : undefined
                                        }
                                        href={
                                            node.type === 'article'
                                                ? showArticle({ workspace, article: node.resource_id })
                                                : showCollection({ workspace, collection: node.resource_id })
                                        }
                                    >
                                        {node.title || 'Unbenannt'}
                                    </Link>
                                )}
                            </span>
                        );
                    })}
                {articleTitle !== undefined &&
                    (navigationPath.length === 0 ||
                        (!isCollectionPage && navigationPath[navigationPath.length - 1]?.type === 'collection')) && (
                        <>
                            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                            <span aria-current="page" className="min-w-0 truncate font-medium">
                                {articleTitle || 'Unbenannt'}
                            </span>
                        </>
                    )}
            </nav>
            <div className="flex shrink-0 items-center gap-1">
                <div className="flex items-center gap-2 px-2 text-muted-foreground">
                    <Sun aria-hidden="true" className="size-4" />
                    <Switch
                        aria-label="Darkmode"
                        aria-keyshortcuts="Control+Alt+D Meta+Alt+D"
                        title="Darkmode umschalten (Strg+Alt+D)"
                        checked={darkMode}
                        onCheckedChange={(dark) => changeTheme(dark ? 'dark' : 'light')}
                    />
                    <Moon aria-hidden="true" className="size-4" />
                    <Button
                        type="button"
                        size="sm"
                        variant={theme === 'system' ? 'secondary' : 'ghost'}
                        aria-pressed={theme === 'system'}
                        onClick={() => changeTheme(theme === 'system' ? (darkMode ? 'dark' : 'light') : 'system')}
                    >
                        System
                    </Button>
                </div>
                {onToggleInspector && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Inspector umschalten"
                        aria-keyshortcuts="Control+Alt+I Meta+Alt+I"
                        title="Inspector umschalten (Strg+Alt+I)"
                        aria-expanded={inspectorOpen}
                        onClick={onToggleInspector}
                    >
                        <PanelRight />
                    </Button>
                )}
                <DropdownMenu>
                    <DropdownMenuTrigger
                        render={
                            <Button
                                aria-label="Benutzermenü öffnen"
                                className="rounded-full"
                                size="icon"
                                variant="ghost"
                            >
                                <Avatar size="sm">
                                    <AvatarFallback>{initials}</AvatarFallback>
                                </Avatar>
                            </Button>
                        }
                    />
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuGroup>
                            <DropdownMenuLabel>
                                <p className="truncate text-sm font-medium text-foreground">{auth.user.name}</p>
                                <p className="truncate font-normal">{auth.user.email}</p>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                render={
                                    <Link href={profileEdit()}>
                                        <Settings />
                                        Einstellungen
                                    </Link>
                                }
                            />
                            <DropdownMenuItem
                                variant="destructive"
                                render={
                                    <Link as="button" href={logout()} method="post">
                                        <LogOut />
                                        Abmelden
                                    </Link>
                                }
                            />
                        </DropdownMenuGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}
