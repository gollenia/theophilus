import { Link } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { InboxTooltip } from '@/components/inbox/InboxTooltip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ControlTooltip } from '@/components/ui/tooltip';
import { areaRoutes } from './areaRoutes';
import { areas } from './areas';

interface SidebarToolsProps {
    component: string;
    unreadCount: number;
    mobile: boolean;
    onNavigate: () => void;
}

export function SidebarTools({ component, unreadCount, mobile, onNavigate }: SidebarToolsProps) {
    const { t } = useTranslation('navigation');

    return (
        <nav
            aria-label={t('sidebar.tools')}
            className={mobile ? '-mx-3 flex shrink-0 border-t border-border px-1 pt-1.5' : 'flex items-center gap-1'}
        >
            {areas.map(({ code: key, icon: Icon }) => {
                const active = component.startsWith(`${key}/`);
                const highlighted = active && (mobile || (key !== 'inbox' && key !== 'calendar'));
                const unread = key === 'inbox' && unreadCount > 0;
                const label = t(`sidebar.${key}`);
                const trigger = (
                    <Button
                        key={key}
                        aria-label={unread ? t('sidebar.unread', { count: unreadCount }) : label}
                        size="icon-sm"
                        variant={highlighted ? 'secondary' : 'ghost'}
                        className={
                            mobile
                                ? 'h-auto min-h-14 min-w-0 flex-1 flex-col gap-1 py-1 text-[11px] leading-tight'
                                : 'relative'
                        }
                        render={
                            <Link
                                href={areaRoutes[key]()}
                                aria-current={active ? 'page' : undefined}
                                onStart={mobile ? onNavigate : undefined}
                            />
                        }
                    >
                        <span className="relative inline-flex">
                            <Icon aria-hidden className={mobile ? 'size-6' : 'size-4'} />
                            {unread && (
                                <Badge
                                    aria-hidden
                                    size="xs"
                                    variant="destructive"
                                    className="pointer-events-none absolute -top-2 -right-2.5 tabular-nums md:-top-3"
                                >
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </Badge>
                            )}
                        </span>
                        {mobile && (
                            <span className="max-w-full truncate">
                                {key === 'inbox' ? t('sidebar.postbox') : label}
                            </span>
                        )}
                    </Button>
                );
                return key === 'inbox' ? (
                    <InboxTooltip key={key} unreadCount={unreadCount} mobile={mobile} onNavigate={onNavigate}>
                        {trigger}
                    </InboxTooltip>
                ) : (
                    <ControlTooltip label={label} key={key} side={mobile ? 'top' : 'bottom'}>
                        {trigger}
                    </ControlTooltip>
                );
            })}
        </nav>
    );
}
