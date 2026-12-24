import { format } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Calendar8 } from '@/components/ui/calendar-8';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { parseDate } from '../propertyFormatting';

export function DateEditor({
    value,
    onSave,
    onClose,
    label,
}: {
    value: string | null;
    onSave: (value: string | null) => void;
} & ({ label: string; onClose?: never } | { label?: never; onClose: (save?: boolean) => void })) {
    const [open, setOpen] = useState(!!onClose);
    function select(next: string | null) {
        onSave(next);
        if (onClose) onClose();
        else setOpen(false);
    }
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const date = parseDate(value);
    const currentYear = new Date().getFullYear();
    const startMonth = date && date.getFullYear() < currentYear - 100 ? new Date(date) : new Date(currentYear - 100, 0);
    const endMonth = date && date.getFullYear() > currentYear + 100 ? new Date(date) : new Date(currentYear + 100, 11);
    startMonth.setMonth(0, 1);
    endMonth.setMonth(11, 1);
    return (
        <Popover
            open={open}
            onOpenChange={(open, details) => {
                if (!onClose) {
                    setOpen(open);
                    return;
                }
                if (!open && details.reason === 'outside-press') {
                    details.cancel();
                    return;
                }
                if (!open) onClose(false);
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant={onClose ? 'ghost' : 'outline'}
                        className={
                            onClose
                                ? 'h-full w-full justify-start rounded-none border-0 font-normal'
                                : 'h-11 w-full min-w-0 justify-start font-normal tabular-nums sm:h-9'
                        }
                    >
                        {label && <span className="sr-only">{label}</span>}
                        <CalendarIcon />
                        {date ? formats.formatDate(value) : tView('chooseDate')}
                    </Button>
                }
            />
            <PopoverContent
                align="start"
                className="max-h-(--available-height) w-fit max-w-(--available-width) gap-2 overflow-auto overscroll-contain p-1"
            >
                <Calendar8
                    date={date}
                    startMonth={startMonth}
                    endMonth={endMonth}
                    onSelect={(selected) => {
                        if (selected) select(format(selected, 'yyyy-MM-dd'));
                    }}
                />
                <div className="flex items-center justify-between gap-1">
                    <Button type="button" variant="ghost" onClick={() => select(format(new Date(), 'yyyy-MM-dd'))}>
                        {tView('today')}
                    </Button>
                    {date && (
                        <Button type="button" variant="ghost" onClick={() => select(null)}>
                            <X />
                            {tView('clearDate')}
                        </Button>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
