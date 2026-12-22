import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Task } from './tasks';
import type { TaskStore } from './useTasks';

export function QuickTask({
    workspace,
    status,
    store,
    open,
}: {
    workspace: number | null;
    status?: Task['status'];
    store: TaskStore;
    open: (id: number) => void;
}) {
    const { t: tPlan } = useTranslation('planning');

    const [quick, change] = useState('');
    return (
        <form
            className={`flex items-center gap-2 px-2 py-3 ${status ? '' : 'border-b border-neutral-300 dark:border-neutral-700'}`}
            onSubmit={async (e) => {
                e.preventDefault();
                if (!quick.trim() || store.busy) return;
                const title = quick.trim();
                if (
                    await store.create({ title, workspace_id: workspace, status }, (id) =>
                        toast.success(tPlan('taskCreated'), {
                            action: { label: tPlan('open'), onClick: () => open(id) },
                        }),
                    )
                )
                    change('');
            }}
        >
            <Plus size={18} className="shrink-0 text-muted-foreground" />
            <Input
                className="flex-1"
                aria-label={tPlan('addTask')}
                placeholder={tPlan('addTask')}
                maxLength={255}
                value={quick}
                onChange={(e) => change(e.target.value)}
            />
            {quick.trim() && (
                <Button disabled={!!store.busy} type="submit">
                    {tPlan('add')}
                </Button>
            )}
        </form>
    );
}
