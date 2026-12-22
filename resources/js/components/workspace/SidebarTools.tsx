import { Link } from '@inertiajs/react';
import { CalendarDays, Inbox, Lightbulb, ListChecks, Tags } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { index as calendarIndex } from '@/routes/google-calendar';
import { page as ideasPage } from '@/routes/ideas';
import { index as inboxIndex } from '@/routes/inbox';
import { page as tasksPage } from '@/routes/tasks';

const tools = [
    { key: 'inbox', icon: Inbox, href: inboxIndex },
    { key: 'calendar', icon: CalendarDays, href: calendarIndex },
    { key: 'tasks', icon: ListChecks, href: tasksPage },
    { key: 'ideas', icon: Lightbulb, href: ideasPage },
    { key: 'tags', icon: Tags, href: () => '/tags' },
] as const;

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
            className={mobile ? '-mx-3 flex shrink-0 border-y border-border px-1 py-1.5' : 'flex items-center gap-1'}
        >
            {tools.map(({ key, icon: Icon, href }) => {
                const active = component.startsWith(`${key}/`);
                const highlighted = active && (mobile || (key !== 'inbox' && key !== 'calendar'));
                const unread = key === 'inbox' && unreadCount > 0;
                const label = t(`sidebar.${key}`);
                return (
                    <Button
                        key={key}
                        aria-label={unread ? t('sidebar.unread', { count: unreadCount }) : label}
                        title={label}
                        size="icon-sm"
                        variant={highlighted ? 'secondary' : 'ghost'}
                        className={
                            mobile
                                ? 'h-auto min-h-14 min-w-0 flex-1 flex-col gap-1 py-1 text-[11px] leading-tight'
                                : 'relative'
                        }
                        render={
                            <Link
                                href={href()}
                                aria-current={active ? 'page' : undefined}
                                onStart={mobile ? onNavigate : undefined}
                            />
                        }
                    >
                        {mobile ? (
                            <>
                                <span className="relative">
                                    <Icon aria-hidden className="size-6" />
                                    {unread && (
                                        <span
                                            aria-hidden
                                            className="absolute -top-1 -right-2 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 text-primary-foreground"
                                        >
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </span>
                                <span className="max-w-full truncate">
                                    {key === 'inbox' ? t('sidebar.postbox') : label}
                                </span>
                            </>
                        ) : (
                            <>
                                <Icon aria-hidden />
                                {unread && (
                                    <span
                                        aria-hidden
                                        className="absolute top-0 right-0 size-2 rounded-full bg-blue-400"
                                    />
                                )}
                            </>
                        )}
                    </Button>
                );
            })}
        </nav>
    );
}
