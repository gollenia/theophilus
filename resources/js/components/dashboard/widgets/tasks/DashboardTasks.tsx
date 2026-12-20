import { createContext, type ReactNode, useContext } from 'react';
import { type TaskStore, useTasks } from '@/components/tasks/useTasks';

const TasksContext = createContext<{ store: TaskStore; workspaceId?: number } | null>(null);

export function useDashboardTasks() {
    const value = useContext(TasksContext);
    if (!value) throw new Error('Missing dashboard task provider');
    return value;
}

type Props = { workspaceId?: number; mode: 'open' | 'all'; children: ReactNode };

function TaskProvider({ workspaceId, mode, children }: Props) {
    const store = useTasks({ workspaceId, filter: mode });
    return <TasksContext.Provider value={{ store, workspaceId }}>{children}</TasksContext.Provider>;
}

export function DashboardTasks({ workspaceId, mode, children }: Omit<Props, 'mode'> & { mode: Props['mode'] | null }) {
    if (!mode) return children;
    return (
        <TaskProvider key={`${workspaceId}-${mode}`} workspaceId={workspaceId} mode={mode}>
            {children}
        </TaskProvider>
    );
}
