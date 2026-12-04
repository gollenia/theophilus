import type { ChangeEvent } from 'react';
import type { DropdownNavProps, DropdownProps } from 'react-day-picker';

import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

function CalendarDropdown(props: DropdownProps) {
    return (
        <Select
            disabled={props.disabled}
            onValueChange={(value) => {
                if (props.onChange && value !== null) {
                    props.onChange({ target: { value: String(value) } } as ChangeEvent<HTMLSelectElement>);
                }
            }}
            value={String(props.value)}
        >
            <SelectTrigger aria-label={props['aria-label']} className="first:grow">
                <SelectValue>{props.options?.find((option) => option.value === props.value)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
                {props.options?.map((option) => (
                    <SelectItem disabled={option.disabled} key={option.value} value={String(option.value)}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function CalendarDropdownNav(props: DropdownNavProps) {
    return <div className="flex w-full items-center gap-2">{props.children}</div>;
}

export function Calendar8({
    date,
    onSelect,
    startMonth,
    endMonth,
}: {
    date: Date | undefined;
    onSelect: (date: Date | undefined) => void;
    startMonth: Date;
    endMonth: Date;
}) {
    return (
        <Card className="p-0">
            <CardContent className="p-0">
                <Calendar
                    captionLayout="dropdown"
                    classNames={{
                        month_caption: 'mx-0',
                    }}
                    components={{
                        Dropdown: CalendarDropdown,
                        DropdownNav: CalendarDropdownNav,
                    }}
                    defaultMonth={date}
                    hideNavigation
                    mode="single"
                    onSelect={onSelect}
                    selected={date}
                    startMonth={startMonth}
                    endMonth={endMonth}
                />
            </CardContent>
        </Card>
    );
}
