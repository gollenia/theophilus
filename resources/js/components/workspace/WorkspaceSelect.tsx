import { Globe, Layers } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

interface WorkspaceSelectProps {
    workspaces: WorkspaceSummary[];
    value: string;
    onChange: (value: string) => void;
    includeAll?: boolean;
    includeGeneral?: boolean;
    className?: string;
}

export function WorkspaceSelect({
    workspaces,
    value,
    onChange,
    includeAll = false,
    includeGeneral = false,
    className,
}: WorkspaceSelectProps) {
    const options = [
        ...(includeAll ? [{ value: 'all', name: 'Alle Workspaces', icon: <Layers aria-hidden="true" /> }] : []),
        ...(includeGeneral ? [{ value: 'general', name: 'Allgemein', icon: <Globe aria-hidden="true" /> }] : []),
        ...workspaces.map((workspace) => ({
            value: String(workspace.id),
            name: workspace.name,
            icon: (
                <WorkspaceIcon workspace={workspace} className="size-4 shrink-0 object-contain text-center leading-4" />
            ),
        })),
    ];
    const selected = options.find((option) => option.value === value);
    return (
        <Select
            value={value}
            onValueChange={(next) => {
                if (next !== null) onChange(next);
            }}
        >
            <SelectTrigger aria-label="Workspace auswählen" className={className}>
                <SelectValue className="min-w-0">
                    {selected?.icon}
                    <span className="truncate">{selected?.name ?? 'Workspace auswählen'}</span>
                </SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} align="start" className="min-w-48">
                {options.map((option) => (
                    <SelectItem label={option.name} key={option.value} value={option.value}>
                        {option.icon}
                        <span className="truncate">{option.name}</span>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
