import { Link, usePage } from '@inertiajs/react';
import { LogOut, Settings, SquareTerminal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { logout } from '@/routes';
import { type SidebarUser, UserAvatar } from './UserAvatar';
import { useShortcutModifier } from './useShortcutModifier';

export function SidebarAccount({
    collapsed,
    openPanel,
}: {
    collapsed: boolean;
    openPanel: (panel: 'commands' | 'settings') => void;
}) {
    const { t } = useTranslation('navigation');
    const modifier = useShortcutModifier();
    const {
        auth: { user },
    } = usePage<{ auth: { user: SidebarUser } }>().props;

    const trigger = (
        <DropdownMenuTrigger
            render={
                <Button
                    type="button"
                    variant="ghost"
                    size={collapsed ? 'icon-sm' : 'lg'}
                    aria-label={t('account.open')}
                    className={collapsed ? 'p-0' : 'h-12 w-full justify-start gap-2 px-2'}
                >
                    <UserAvatar user={user} />
                    {!collapsed && (
                        <span className="grid min-w-0 flex-1 text-left leading-tight">
                            <span className="truncate text-sm font-medium">{user.name}</span>
                            <span className="truncate text-xs font-normal text-muted-foreground">
                                {user.is_admin ? t('account.admin') : t('account.user')}
                            </span>
                        </span>
                    )}
                </Button>
            }
        />
    );

    return (
        <div className="mt-auto flex shrink-0 justify-center pt-2">
            <DropdownMenu>
                {collapsed ? (
                    <Tooltip>
                        <TooltipTrigger render={trigger} />
                        <TooltipContent side="right">{user.name}</TooltipContent>
                    </Tooltip>
                ) : (
                    trigger
                )}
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
                            <SquareTerminal /> {t('account.commands')}{' '}
                            <Kbd className="ml-auto">{`${modifier} ⇧ K`}</Kbd>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.setTimeout(() => openPanel('settings'), 0)}>
                            <Settings /> {t('account.settings')}
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" render={<Link as="button" href={logout()} method="post" />}>
                        <LogOut /> {t('account.logout')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
