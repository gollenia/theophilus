import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n';
import { type Task, today } from './tasks';

export function TaskDueDate({ task }: { task: Task }) {
    const { calendarDay, clockTime } = useFormatters();
    const { t: tPlan } = useTranslation('planning');

    const date = task.due_date;
    if (!date) return null;
    const done = task.status === 'completed';
    return (
        <time
            dateTime={date}
            className={`ml-auto shrink-0 text-sm ${date < today() && !done ? 'text-destructive' : 'text-muted-foreground'}`}
        >
            {date === today()
                ? tPlan('today')
                : calendarDay(date, date.slice(0, 4) !== today().slice(0, 4) ? 'numeric' : false)}{' '}
            {clockTime(task.due_time)}
        </time>
    );
}
