import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    Ellipsis,
    FileDown,
    Menu,
    Moon,
    PanelLeft,
    PanelRight,
    Presentation,
    Printer,
    Sparkles,
    Sun,
} from 'lucide-react';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { colorStyle } from '@/lib/color-palette';
import { isDarkMode, setDarkMode, subscribeToThemeChanges } from '@/lib/theme';
import { print as printArticle, show as showArticle } from '@/routes/articles';
import { show as showCollection } from '@/routes/collections';
import { show as workspaceShow } from '@/routes/workspaces';

interface WorkspaceTopbarProps {
    articleTitle?: string;
    activeArticleId?: number;
    navigationPath: ArticleTreeItem[];
    isCollectionPage: boolean;
    onToggleInspector?: () => void;
    inspectorOpen?: boolean;
    onToggleCollectionNavigation?: () => void;
    collectionNavigationOpen?: boolean;
    onOpenPresentation?: () => void;
    onExportPdf?: () => void;
    documentSaveIndicator?: ReactNode;
    mcpCreated?: boolean;
    onOpenMobileSidebar: () => void;
    mobileSidebarOpen: boolean;
    workspace?: WorkspaceSummary;
}

type PageProps = { workspace?: WorkspaceSummary };

export function WorkspaceTopbar({
    articleTitle,
    activeArticleId,
    workspace,
    navigationPath,
    isCollectionPage,
    onToggleInspector,
    inspectorOpen,
    onToggleCollectionNavigation,
    collectionNavigationOpen,
    onOpenPresentation,
    onExportPdf,
    documentSaveIndicator,
    mcpCreated,
    onOpenMobileSidebar,
    mobileSidebarOpen,
}: WorkspaceTopbarProps) {
    const {
        component,
        url,
        props: { workspace: currentWorkspace },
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

    return (
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
            <div className="flex min-w-0 items-center gap-1">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0 md:hidden"
                    onClick={onOpenMobileSidebar}
                    aria-label="Seitenleiste öffnen"
                    aria-expanded={mobileSidebarOpen}
                    aria-controls="mobile-workspace-sidebar"
                >
                    <Menu aria-hidden="true" />
                </Button>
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
                <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-sm md:flex">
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
                                <span
                                    key={`${node.type}-${node.resource_id}`}
                                    className="flex min-w-0 items-center gap-1"
                                >
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0 text-muted-foreground"
                                    />
                                    {current ? (
                                        <span aria-current="page" className="truncate font-medium">
                                            {articleTitle || node.title || 'Unbenannt'}
                                        </span>
                                    ) : (
                                        <Link
                                            className="truncate text-muted-foreground hover:text-foreground"
                                            only={
                                                node.type === 'article'
                                                    ? articleNavigationProps(
                                                          component,
                                                          currentWorkspace?.id,
                                                          workspace.id,
                                                      )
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
                            (!isCollectionPage &&
                                navigationPath[navigationPath.length - 1]?.type === 'collection')) && (
                            <>
                                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                                <span aria-current="page" className="min-w-0 truncate font-medium">
                                    {articleTitle || 'Unbenannt'}
                                </span>
                            </>
                        )}
                </nav>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {documentSaveIndicator}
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
                {mcpCreated && (
                    <span
                        role="img"
                        aria-label="Ursprünglich über MCP erstellt"
                        title="Ursprünglich über MCP erstellt"
                        className="flex size-9 items-center justify-center text-muted-foreground"
                    >
                        <Sparkles aria-hidden="true" className="size-4" />
                    </span>
                )}
                {(onOpenPresentation || onExportPdf || (workspace && activeArticleId)) && (
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Weitere Dokumentaktionen"
                                    title="Weitere Dokumentaktionen"
                                />
                            }
                        >
                            <Ellipsis aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-max max-w-[calc(100vw-1rem)]">
                            {onOpenPresentation && (
                                <DropdownMenuItem onClick={onOpenPresentation}>
                                    <Presentation aria-hidden="true" /> Vortragsmodus
                                </DropdownMenuItem>
                            )}
                            {onExportPdf && (
                                <DropdownMenuItem onClick={onExportPdf}>
                                    <FileDown aria-hidden="true" /> Als PDF exportieren
                                </DropdownMenuItem>
                            )}
                            {workspace && activeArticleId && (
                                <DropdownMenuItem
                                    render={
                                        <Link
                                            href={printArticle.url(
                                                { workspace, article: activeArticleId },
                                                { query: { return_to: url } },
                                            )}
                                        />
                                    }
                                >
                                    <Printer aria-hidden="true" /> Drucken
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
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
            </div>
        </header>
    );
}
