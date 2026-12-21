import { Link, usePage } from '@inertiajs/react';
import {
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
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { isDarkMode, setDarkMode, subscribeToThemeChanges } from '@/lib/theme';
import { print as printArticle } from '@/routes/articles';
import { WorkspaceBreadcrumbs } from './WorkspaceBreadcrumbs';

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
    statusIndicator?: ReactNode;
    mcpCreated?: boolean;
    onOpenMobileSidebar: () => void;
    mobileSidebarOpen: boolean;
    workspace?: WorkspaceSummary;
}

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
    statusIndicator,
    mcpCreated,
    onOpenMobileSidebar,
    mobileSidebarOpen,
}: WorkspaceTopbarProps) {
    const { url } = usePage();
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
            <div className="flex min-w-0 flex-1 items-center gap-1">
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
                        aria-label="Sammlungsnavigation umschalten"
                        aria-controls="collection-navigation"
                        aria-expanded={collectionNavigationOpen}
                        title="Sammlungsnavigation"
                    >
                        <PanelLeft aria-hidden="true" />
                    </Button>
                )}
                {workspace && (
                    <WorkspaceBreadcrumbs
                        workspace={workspace}
                        navigationPath={navigationPath}
                        isCollectionPage={isCollectionPage}
                        articleTitle={articleTitle}
                    />
                )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {statusIndicator}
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
