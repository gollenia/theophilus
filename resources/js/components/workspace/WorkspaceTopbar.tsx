import { Link, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut, UserRound } from 'lucide-react';

import type { WorkspaceSummary } from '@/components/workspace/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { logout } from '@/routes';
import { edit as profileEdit } from '@/routes/profile';
import { index as workspacesIndex, show as workspaceShow } from '@/routes/workspaces';

interface WorkspaceTopbarProps {
    articleTitle?: string;
    workspace?: WorkspaceSummary;
}

interface AuthUser {
    name: string;
    email: string;
}

interface PageProps {
    auth: {
        user: AuthUser;
    };
}

export function WorkspaceTopbar({ articleTitle, workspace }: WorkspaceTopbarProps) {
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
                <Link className="shrink-0 text-muted-foreground hover:text-foreground" href={workspacesIndex()}>Workspaces</Link>
                {workspace && <>
                    <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                    <Link className="min-w-0 truncate text-muted-foreground hover:text-foreground" href={workspaceShow(workspace)}>{workspace.name}</Link>
                </>}
                {articleTitle && <>
                    <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                    <span aria-current="page" className="min-w-0 truncate font-medium">{articleTitle}</span>
                </>}
            </nav>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button aria-label="Benutzermenü öffnen" className="rounded-full" size="icon" variant="ghost">
                        <Avatar size="sm">
                            <AvatarFallback>{initials}</AvatarFallback>
                        </Avatar>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>
                        <p className="truncate text-sm font-medium text-foreground">{auth.user.name}</p>
                        <p className="truncate font-normal">{auth.user.email}</p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                        <Link href={profileEdit()}>
                            <UserRound />
                            Profil
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild variant="destructive">
                        <Link as="button" href={logout()} method="post">
                            <LogOut />
                            Abmelden
                        </Link>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </header>
    );
}
