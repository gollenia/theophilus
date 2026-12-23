import { router } from '@inertiajs/react';
import { addDays, addMonths, format } from 'date-fns';
import { BellPlus, CalendarClock, CalendarDays, Flag, FlagOff, Mail, MailOpen, Trash2 } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { reschedule, update } from '@/routes/inbox';
import type { InboxItem } from './InboxPanel';

const day = (date: Date) => format(date, 'yyyy-MM-dd');

export function InboxActions({
    item,
    children,
    onOpen,
    onDelete,
}: {
    item: InboxItem;
    children: ReactElement;
    onOpen?: () => void;
    onDelete: () => void;
}) {
    const { t } = useTranslation('library');
    const { t: common } = useTranslation('common');
    const [date, setDate] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const action = item.type === 'article_reminder' ? t('remindAgain') : t('changeDueDate');
    const proposal = item.type === 'mcp_create' || item.type === 'mcp_edit';
    function change(data: { flagged: boolean } | { unread: true }) {
        router.patch(update.url(item.id), data, { preserveScroll: true });
    }
    function schedule(value: string) {
        router.post(
            reschedule.url(item.id),
            { date: value, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    setDate(null);
                    toast.success(t('rescheduled'));
                },
                onError: (errors) => toast.error(errors.date || errors.timezone || common('requestFailed')),
            },
        );
    }
    const Menu = onOpen ? ContextMenu : DropdownMenu;
    const MenuTrigger = onOpen ? ContextMenuTrigger : DropdownMenuTrigger;
    const MenuContent = onOpen ? ContextMenuContent : DropdownMenuContent;
    const MenuItem = onOpen ? ContextMenuItem : DropdownMenuItem;
    const MenuSub = onOpen ? ContextMenuSub : DropdownMenuSub;
    const MenuSubTrigger = onOpen ? ContextMenuSubTrigger : DropdownMenuSubTrigger;
    const MenuSubContent = onOpen ? ContextMenuSubContent : DropdownMenuSubContent;
    const MenuSeparator = onOpen ? ContextMenuSeparator : DropdownMenuSeparator;
    return (
        <>
            <Menu>
                <MenuTrigger render={children} />
                <MenuContent
                    align={onOpen ? 'start' : 'end'}
                    alignOffset={0}
                    className="w-max max-w-[calc(100vw-1rem)] min-w-52 max-md:[&_[role=menuitem]]:min-h-11"
                >
                    {onOpen && (
                        <MenuItem onClick={onOpen}>
                            <MailOpen />
                            {t('open')}
                        </MenuItem>
                    )}
                    {item.read_at && (
                        <MenuItem onClick={() => change({ unread: true })}>
                            <Mail />
                            {t('markUnread')}
                        </MenuItem>
                    )}
                    <MenuItem onClick={() => change({ flagged: !item.flagged })}>
                        {item.flagged ? <FlagOff /> : <Flag />}
                        {item.flagged ? t('unflag') : t('flag')}
                    </MenuItem>
                    {item.can_reschedule && (
                        <MenuSub>
                            <MenuSubTrigger className="gap-2">
                                {item.type === 'article_reminder' ? <BellPlus /> : <CalendarClock />}
                                {action}
                            </MenuSubTrigger>
                            <MenuSubContent className="w-max max-md:[&_[role=menuitem]]:min-h-11">
                                <MenuItem onClick={() => schedule(day(addDays(new Date(), 1)))}>
                                    {t('tomorrow')}
                                </MenuItem>
                                <MenuItem onClick={() => schedule(day(addDays(new Date(), 7)))}>
                                    {t('nextWeek')}
                                </MenuItem>
                                <MenuItem onClick={() => schedule(day(addMonths(new Date(), 1)))}>
                                    {t('nextMonth')}
                                </MenuItem>
                                <MenuItem onClick={() => setDate(day(addDays(new Date(), 1)))}>
                                    <CalendarDays />
                                    {t('pickDate')}
                                </MenuItem>
                            </MenuSubContent>
                        </MenuSub>
                    )}
                    <MenuSeparator />
                    <MenuItem variant="destructive" onClick={onDelete}>
                        <Trash2 />
                        {proposal ? t('reject') : t('delete')}
                    </MenuItem>
                </MenuContent>
            </Menu>
            {date !== null && (
                <Dialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setDate(null);
                    }}
                >
                    <DialogContent className="sm:max-w-sm">
                        <DialogTitle>{action}</DialogTitle>
                        <form
                            className="grid gap-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                schedule(date);
                            }}
                        >
                            <Input
                                aria-label={t('pickDate')}
                                required
                                type="date"
                                min={day(addDays(new Date(), 1))}
                                value={date}
                                onChange={(event) => setDate(event.target.value)}
                            />
                            <DialogFooter>
                                <Button variant="outline" type="button" onClick={() => setDate(null)}>
                                    {t('cancel')}
                                </Button>
                                <Button type="submit" disabled={saving}>
                                    {common('save')}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
