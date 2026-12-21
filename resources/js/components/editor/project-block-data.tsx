import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { type TaskStore, useTasks } from '@/components/tasks/useTasks';

const ProjectBlocksContext = createContext<{ store: TaskStore; enable: (value: boolean) => void } | null>(null);

export function ProjectBlocksProvider({ children }: { children: ReactNode }) {
    const [enabled, enable] = useState(false);
    const store = useTasks({ enabled, filter: 'projects' });
    return <ProjectBlocksContext.Provider value={{ store, enable }}>{children}</ProjectBlocksContext.Provider>;
}

export function useProjectBlocks() {
    const context = useContext(ProjectBlocksContext);
    const enable = context?.enable;
    useEffect(() => {
        enable?.(true);
    }, [enable]);
    return context?.store;
}
