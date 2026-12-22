import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { colorStyle } from '@/lib/color-palette';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

export function WorkspaceFilterButton({
    workspace,
    selected,
    onClick,
}: {
    workspace?: WorkspaceSummary;
    selected: boolean;
    onClick: () => void;
}) {
    const { t } = useTranslation('common');
    const workspaceLabel = workspace?.name ?? t('workspace.general');
    return (
        <Button
            variant="ghost"
            size="icon-xs"
            type="button"
            aria-label={workspace ? t('workspace.filter', { name: workspace.name }) : t('workspace.filterGeneral')}
            aria-pressed={selected}
            title={t(selected ? 'workspace.removeFilter' : 'workspace.applyFilter', { name: workspaceLabel })}
            onClick={onClick}
            className={`size-6 cursor-pointer rounded-md transition-shadow hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring ${colorStyle(workspace?.color).icon}`}
        >
            {workspace ? (
                <WorkspaceIcon workspace={workspace} className="size-4 shrink-0 object-contain text-center leading-4" />
            ) : (
                <Globe aria-hidden="true" size={16} />
            )}
        </Button>
    );
}
