import { format } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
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
}: {
    value: string | null;
    onSave: (value: string | null) => void;
    onClose: (save?: boolean) => void;
}) {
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
                        {date ? formats.formatDate(value) : tView('chooseDate')}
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
                        {tView('clearDate')}
                    </Button>
                )}
            </PopoverContent>
        </Popover>
    );
}
