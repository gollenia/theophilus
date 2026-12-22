import type { TFunction } from 'i18next';
import { Circle, Columns3, ListChecks } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';

export function tasksPreview(t: TFunction<'planning'>) {
    return {
        label: t('myTasks'),
        icon: ListChecks,
        description: t('taskWidget'),
        preview: <PageListPreview icon={Circle} items={[t('prepare'), t('meeting'), t('order')]} />,
    };
}

export function taskKanbanPreview(t: TFunction<'planning'>) {
    return {
        label: t('taskBoard'),
        icon: Columns3,
        description: t('boardWidget'),
        preview: (
            <div className="grid grid-cols-3 gap-1 text-[10px]">
                {(['pending', 'inProgress', 'completed'] as const).map((status) => (
                    <div key={status} className="space-y-1 rounded bg-muted p-1">
                        <strong>{t(status)}</strong>
                        <div className="h-6 rounded border bg-card" />
                        {status === 'pending' && <div className="h-6 rounded border bg-card" />}
                    </div>
                ))}
            </div>
        ),
    };
}
