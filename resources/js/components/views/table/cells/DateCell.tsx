import { format } from 'date-fns';
import { formatDate, parseDate } from '../propertyFormatting';
import { CalendarIcon, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Calendar8 } from '@/components/ui/calendar-8';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function DateEditor({
    value,
    onSave,
    onClose,
}: {
    value: string | null;
    onSave: (value: string | null) => void;
    onClose: (save?: boolean) => void;
}) {
    const date = parseDate(value);
    const currentYear = new Date().getFullYear();
    const startMonth = date && date.getFullYear() < currentYear - 100 ? new Date(date) : new Date(currentYear - 100, 0);
    const endMonth = date && date.getFullYear() > currentYear + 100 ? new Date(date) : new Date(currentYear + 100, 11);
    startMonth.setMonth(0, 1);
    endMonth.setMonth(11, 1);
    return (
        <Popover
            defaultOpen
            onOpenChange={(open, details) => {
                if (!open && details.reason === 'outside-press') {
                    details.cancel();
                    return;
                }
                if (!open) onClose(false);
            }}
        >
            <PopoverTrigger
                render={
                    <Button className="h-full w-full justify-start rounded-none border-0 font-normal" variant="ghost">
                        <CalendarIcon />
                        {date ? formatDate(value) : 'Datum wählen'}
                    </Button>
                }
            />
            <PopoverContent align="start">
                <Calendar8
                    date={date}
                    startMonth={startMonth}
                    endMonth={endMonth}
                    onSelect={(selected) => {
                        if (selected) {
                            onSave(format(selected, 'yyyy-MM-dd'));
                            onClose();
                        }
                    }}
                />
                {date && (
                    <Button
                        className="w-full"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            onSave(null);
                            onClose();
                        }}
                    >
                        <X />
                        Datum löschen
                    </Button>
                )}
            </PopoverContent>
        </Popover>
    );
}
