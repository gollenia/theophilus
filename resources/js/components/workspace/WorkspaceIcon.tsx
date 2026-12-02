import { Folder, icons } from 'lucide-react';

import type { WorkspaceSummary } from '@/components/workspace/types';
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
        return <img alt="" className={className} src={showWorkspaceIcon.url(workspace)} />;
    }

    const Icon =
        workspace.icon_type === 'lucide' && workspace.icon && workspace.icon in icons
            ? icons[workspace.icon as keyof typeof icons]
            : Folder;

    return <Icon aria-hidden="true" className={className} />;
}
