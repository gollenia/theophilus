import { Link, usePage } from '@inertiajs/react';
import { LogOut, Settings, SquareTerminal } from 'lucide-react';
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
import { Kbd } from '@/components/ui/kbd';

import { logout } from '@/routes';
import { type SidebarUser, UserAvatar } from './UserAvatar';

export function SidebarAccount({
    collapsed,
    openPanel,
}: {
    collapsed: boolean;
    openPanel: (panel: 'commands' | 'settings') => void;
}) {
    const {
        auth: { user },
    } = usePage<{ auth: { user: SidebarUser } }>().props;

    return (
        <div
            className={`mt-auto shrink-0 border-t border-neutral-300 pt-3 dark:border-neutral-700 ${collapsed ? 'flex flex-col items-center gap-1' : 'flex items-center gap-1'}`}
        >
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            aria-label="Benutzermenü öffnen"
                            className={
                                collapsed ? 'size-8 p-0' : 'h-auto min-w-0 flex-1 justify-start gap-2 px-1 py-1.5'
                            }
                        >
                            <UserAvatar user={user} />
                            {!collapsed && <span className="min-w-0 truncate text-sm font-medium">{user.name}</span>}
                        </Button>
                    }
                />
                <DropdownMenuContent side="top" align="start" className="w-56">
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>
                            <span className="block truncate">{user.name}</span>
                            <span className="block truncate text-xs font-normal text-muted-foreground">
                                {user.email}
                            </span>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => window.setTimeout(() => openPanel('commands'), 0)}>
                            <SquareTerminal /> Befehle <Kbd className="ml-auto">Strg ⇧ K</Kbd>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.setTimeout(() => openPanel('settings'), 0)}>
                            <Settings /> Einstellungen
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" render={<Link as="button" href={logout()} method="post" />}>
                        <LogOut /> Abmelden
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
