import { Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { type ReactElement, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { request } from '@/lib/json-request';
import { index, preview } from '@/routes/inbox';
import type { InboxItem } from './InboxPanel';

type PreviewItem = Pick<InboxItem, 'id' | 'title' | 'read_at' | 'type'>;

function LatestMessages() {
    const { t } = useTranslation('library');
    const { t: common } = useTranslation('common');
    const [items, setItems] = useState<PreviewItem[] | 'error' | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        request<{ items: PreviewItem[] }>(preview(), undefined, controller.signal)
            .then(({ items }) => setItems(items))
            .catch(() => {
                if (!controller.signal.aborted) setItems('error');
            });
        return () => controller.abort();
    }, []);

    if (items === null) return <span>{common('loading')}</span>;
    if (items === 'error') return <span>{common('requestFailed')}</span>;
    if (!items.length) return <span>{t('emptyInbox')}</span>;

    return (
        <ul className="list-disc space-y-1 pl-4">
            {items.map((item) => (
                <li key={item.id} className={item.read_at ? 'opacity-75' : 'font-medium'}>
                    <span className="sr-only">{t(item.type)} </span>
                    <span className="line-clamp-2 wrap-anywhere">{item.title || t('unavailable')}</span>
                </li>
            ))}
        </ul>
    );
}

export function InboxTooltip({
    children,
    mobile,
    unreadCount,
    onNavigate,
}: {
    children: ReactElement;
    mobile: boolean;
    unreadCount: number;
    onNavigate: () => void;
}) {
    const { t } = useTranslation('library');
    const { inboxLatestUnreadId } = usePage().props;

    return (
        <Tooltip>
            <TooltipTrigger render={children} delay={350} closeDelay={150} />
            <TooltipContent
                side={mobile ? 'top' : 'bottom'}
                sideOffset={8}
                className="w-72 max-w-[calc(100vw-1rem)] flex-col items-stretch gap-2 p-3 text-sm"
            >
                <div className="flex items-center justify-between font-semibold">
                    {t('inbox')}
                    {unreadCount > 0 && (
                        <Badge variant="destructive" size="sm">
                            {t('inboxNew', { count: unreadCount })}
                        </Badge>
                    )}
                </div>
                <LatestMessages key={`${unreadCount}:${inboxLatestUnreadId}`} />
                <Button
                    size="sm"
                    nativeButton={false}
                    className="mt-1 self-end border-neutral-600 bg-neutral-800 text-white hover:bg-neutral-700"
                    render={<Link href={index()} onStart={mobile ? onNavigate : undefined} />}
                >
                    {t('inboxViewAll')} <ArrowRight aria-hidden data-icon="inline-end" />
                </Button>
            </TooltipContent>
        </Tooltip>
    );
}
