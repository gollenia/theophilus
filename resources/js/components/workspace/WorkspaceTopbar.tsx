import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut, Moon, PanelLeft, PanelRight, Presentation, Settings, Sun } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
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
import { colorStyle } from '@/lib/color-palette';
import { isDarkMode, setDarkMode, subscribeToThemeChanges } from '@/lib/theme';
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
    onToggleCollectionNavigation?: () => void;
    collectionNavigationOpen?: boolean;
    onOpenPresentation?: () => void;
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
    onToggleCollectionNavigation,
    collectionNavigationOpen,
    onOpenPresentation,
}: WorkspaceTopbarProps) {
    const {
        component,
        props: { auth, workspace: currentWorkspace },
    } = usePage<PageProps>();
    const darkMode = useSyncExternalStore(subscribeToThemeChanges, isDarkMode, () => false);
    useEffect(() => {
        function toggleDarkMode(event: KeyboardEvent) {
            if (!isWorkspaceShortcut(event, 'd')) return;
            event.preventDefault();
            setDarkMode(!darkMode);
        }
        window.addEventListener('keydown', toggleDarkMode);
        return () => window.removeEventListener('keydown', toggleDarkMode);
    }, [darkMode]);
    const initials = auth.user.name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    return (
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
                {onToggleCollectionNavigation && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={onToggleCollectionNavigation}
                        aria-label="Collection-Navigation umschalten"
                        aria-controls="collection-navigation"
                        aria-expanded={collectionNavigationOpen}
                        title="Collection-Navigation"
                    >
                        <PanelLeft aria-hidden="true" />
                    </Button>
                )}
                {workspace?.role && (
                    <Link
                        className="flex shrink-0 items-center gap-1.5 text-muted-foreground hover:text-foreground"
                        href={workspaceShow(workspace)}
                    >
                        {workspace.color && (
                            <span
                                aria-hidden="true"
                                className={`size-2 shrink-0 rounded-full ${colorStyle(workspace.color).dot}`}
                            />
                        )}
                        {workspace.name}
                    </Link>
                )}
                {workspace && !workspace.role && <span className="text-muted-foreground">{workspace.name}</span>}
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
                        onCheckedChange={setDarkMode}
                    />
                    <Moon aria-hidden="true" className="size-4" />
                </div>
                {onOpenPresentation && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Vortragsmodus öffnen"
                        aria-keyshortcuts="Control+Alt+V Meta+Alt+V"
                        title="Vortragsmodus (Strg+Alt+V)"
                        onClick={onOpenPresentation}
                    >
                        <Presentation aria-hidden="true" />
                    </Button>
                )}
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
