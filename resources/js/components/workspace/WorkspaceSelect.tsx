import { Globe, Layers, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OptionCombobox } from './PagePicker';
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
    searchPlaceholder?: string;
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
    label,
    searchPlaceholder,
    className,
}: WorkspaceSelectProps) {
    const { t } = useTranslation('common');
    const options = [
        ...(includeAll
            ? [
                  {
                      value: 'all',
                      name: includeGlobal || includePersonal ? t('workspace.areas') : t('workspace.all'),
                      icon: <Layers aria-hidden="true" />,
                  },
              ]
            : []),
        ...(includeGeneral
            ? [{ value: 'general', name: t('workspace.general'), icon: <Globe aria-hidden="true" /> }]
            : []),
        ...(includeGlobal
            ? [{ value: 'global', name: t('workspace.global'), icon: <Globe aria-hidden="true" /> }]
            : []),
        ...(includePersonal
            ? [{ value: 'personal', name: t('workspace.personal'), icon: <UserRound aria-hidden="true" /> }]
            : []),
        ...workspaces.map((workspace) => ({
            value: String(workspace.id),
            name: workspace.name,
            icon: (
                <WorkspaceIcon workspace={workspace} className="size-4 shrink-0 object-contain text-center leading-4" />
            ),
        })),
    ];
    if (searchPlaceholder) {
        return (
            <OptionCombobox
                label={label ?? t('workspace.choose')}
                className={className}
                searchPlaceholder={searchPlaceholder}
                value={value}
                options={options.map(({ name, ...option }) => ({ ...option, label: name }))}
                onChange={onChange}
            />
        );
    }
    const selected = options.find((option) => option.value === value);
    return (
        <Select
            value={value}
            onValueChange={(next) => {
                if (next !== null) onChange(next);
            }}
        >
            <SelectTrigger size={size} aria-label={label ?? t('workspace.choose')} className={className}>
                <SelectValue className="min-w-0">
                    {selected?.icon}
                    <span className="truncate">{selected?.name ?? t('workspace.choose')}</span>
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
