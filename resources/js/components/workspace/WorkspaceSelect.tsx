import { Globe, Layers, UserRound } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

interface WorkspaceSelectProps {
    workspaces: WorkspaceSummary[];
    value: string;
    onChange: (value: string) => void;
    includeAll?: boolean;
    includeGeneral?: boolean;
    includeGlobal?: boolean;
    includePersonal?: boolean;
    label?: string;
    size?: 'sm' | 'default';
    className?: string;
}

export function WorkspaceSelect({
    workspaces,
    value,
    onChange,
    size,
    includeAll = false,
    includeGeneral = false,
    includeGlobal = false,
    includePersonal = false,
    label = 'Workspace auswählen',
    className,
}: WorkspaceSelectProps) {
    const options = [
        ...(includeAll
            ? [
                  {
                      value: 'all',
                      name: includeGlobal || includePersonal ? 'Alle Bereiche' : 'Alle Workspaces',
                      icon: <Layers aria-hidden="true" />,
                  },
              ]
            : []),
        ...(includeGeneral ? [{ value: 'general', name: 'Allgemein', icon: <Globe aria-hidden="true" /> }] : []),
        ...(includeGlobal ? [{ value: 'global', name: 'Global', icon: <Globe aria-hidden="true" /> }] : []),
        ...(includePersonal ? [{ value: 'personal', name: 'Persönlich', icon: <UserRound aria-hidden="true" /> }] : []),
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
            <SelectTrigger size={size} aria-label={label} className={className}>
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
