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
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { ControlTooltip } from '@/components/ui/tooltip';
import { isWorkspaceShortcut } from '@/components/workspace/shortcuts';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { isDarkMode, setDarkMode, subscribeToThemeChanges } from '@/lib/theme';
import { print as printArticle } from '@/routes/articles';
import { useShortcutModifier } from './useShortcutModifier';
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
    const { t } = useTranslation('navigation');
    const modifier = useShortcutModifier();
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
                    className="-ml-2 size-11 shrink-0 md:hidden"
                    onClick={onOpenMobileSidebar}
                    aria-label={t('sidebar.open')}
                    aria-expanded={mobileSidebarOpen}
                    aria-controls="mobile-workspace-sidebar"
                >
                    <Menu aria-hidden="true" className="size-6" />
                </Button>
                {onToggleCollectionNavigation && (
                    <ControlTooltip label={t('collection.navigation')}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={onToggleCollectionNavigation}
                            aria-label={t('collection.toggle')}
                            aria-controls="collection-navigation"
                            aria-expanded={collectionNavigationOpen}
                        >
                            <PanelLeft aria-hidden="true" />
                        </Button>
                    </ControlTooltip>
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
                    <ControlTooltip label={t('topbar.toggleDark', { modifier })}>
                        <Switch
                            aria-label={t('topbar.dark')}
                            aria-keyshortcuts="Control+Alt+D Meta+Alt+D"
                            checked={darkMode}
                            onCheckedChange={setDarkMode}
                        />
                    </ControlTooltip>
                    <Moon aria-hidden="true" className="size-4" />
                </div>
                {mcpCreated && (
                    <ControlTooltip label={t('topbar.mcp')}>
                        <span
                            role="img"
                            aria-label={t('topbar.mcp')}
                            className="flex size-9 items-center justify-center text-muted-foreground"
                        >
                            <Sparkles aria-hidden="true" className="size-4" />
                        </span>
                    </ControlTooltip>
                )}
                {(onOpenPresentation || onExportPdf || (workspace && activeArticleId)) && (
                    <DropdownMenu>
                        <ControlTooltip label={t('topbar.more')}>
                            <DropdownMenuTrigger
                                render={
                                    <Button type="button" variant="ghost" size="icon" aria-label={t('topbar.more')} />
                                }
                            >
                                <Ellipsis aria-hidden="true" />
                            </DropdownMenuTrigger>
                        </ControlTooltip>
                        <DropdownMenuContent align="end" className="w-max max-w-[calc(100vw-1rem)]">
                            {onOpenPresentation && (
                                <DropdownMenuItem onClick={onOpenPresentation}>
                                    <Presentation aria-hidden="true" /> {t('topbar.present')}
                                </DropdownMenuItem>
                            )}
                            {onExportPdf && (
                                <DropdownMenuItem onClick={onExportPdf}>
                                    <FileDown aria-hidden="true" /> {t('topbar.pdf')}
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
                                    <Printer aria-hidden="true" /> {t('topbar.print')}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                {onToggleInspector && (
                    <ControlTooltip label={t('topbar.toggleInspector', { modifier })}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('topbar.inspector')}
                            aria-keyshortcuts="Control+Alt+I Meta+Alt+I"
                            aria-expanded={inspectorOpen}
                            onClick={onToggleInspector}
                        >
                            <PanelRight />
                        </Button>
                    </ControlTooltip>
                )}
            </div>
        </header>
    );
}
