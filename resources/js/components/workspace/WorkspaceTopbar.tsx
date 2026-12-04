import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut, PanelRight, UserRound } from 'lucide-react';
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
}

type PageProps = {
    auth: {
        user: AuthUser;
    };
};

export function WorkspaceTopbar({
    articleTitle,
    workspace,
    navigationPath,
    isCollectionPage,
    onToggleInspector,
    inspectorOpen,
}: WorkspaceTopbarProps) {
    const { auth } = usePage<PageProps>().props;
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
            <div className="flex items-center gap-1">
                {onToggleInspector && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Inspector umschalten"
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
                                        <UserRound />
                                        Profil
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
