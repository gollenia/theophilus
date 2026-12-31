import { cn } from 'cn';
import { Folder, icons } from 'lucide-react';

import type { WorkspaceSummary } from '@/components/workspace/types';
import { colorStyle } from '@/lib/color-palette';
import { show as showWorkspaceIcon } from '@/routes/workspaces/icon';

interface WorkspaceIconProps {
    workspace: Pick<WorkspaceSummary, 'slug' | 'icon' | 'icon_type'>;
    className?: string;
}

export function WorkspaceIcon({ workspace, className = 'size-4 shrink-0 text-muted-foreground' }: WorkspaceIconProps) {
    if ((workspace.icon_type === 'emoji' || !workspace.icon_type) && workspace.icon) {
        return (
            <span aria-hidden="true" className={className}>
                {workspace.icon}
            </span>
        );
    }

    if (workspace.icon_type === 'upload') {
        return <img loading="lazy" alt="" className={className} src={showWorkspaceIcon.url(workspace)} />;
    }

    const Icon =
        workspace.icon_type === 'lucide' && workspace.icon && workspace.icon in icons
            ? icons[workspace.icon as keyof typeof icons]
            : Folder;

    return <Icon aria-hidden="true" className={className} />;
}

export function WorkspaceIconBadge({
    workspace,
    size = 'default',
}: {
    workspace: WorkspaceSummary;
    size?: 'default' | 'lg';
}) {
    return (
        <span
            className={cn(
                'flex shrink-0 items-center justify-center',
                size === 'lg' ? 'size-8 rounded-lg' : 'size-6 rounded-md mobile-nav:size-8',
                colorStyle(workspace.color).icon,
            )}
        >
            <WorkspaceIcon workspace={workspace} className="size-4 shrink-0 object-contain text-center leading-4" />
        </span>
    );
}
