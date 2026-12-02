import { router } from '@inertiajs/react';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { update as updateWorkspaceIcon } from '@/routes/workspaces/icon';

import { WorkspaceIcon } from './WorkspaceIcon';
import type { WorkspaceSummary } from './types';

interface WorkspaceIconSelectorProps {
    onOpenChange: (open: boolean) => void;
    open: boolean;
    workspace: WorkspaceSummary;
}

export function WorkspaceIconSelector({ onOpenChange, open, workspace }: WorkspaceIconSelectorProps) {
    const workspaceIconRoute = updateWorkspaceIcon(workspace);

    function selectIcon(iconType: 'emoji' | 'lucide', icon: string): void {
        router.put(
            workspaceIconRoute,
            { icon_type: iconType, icon },
            {
                onSuccess: () => onOpenChange(false),
                preserveScroll: true,
            },
        );
    }

    function uploadIcon(file: File): void {
        router.put(
            workspaceIconRoute,
            { icon_type: 'upload', icon_file: file },
            {
                forceFormData: true,
                onSuccess: () => onOpenChange(false),
                preserveScroll: true,
            },
        );
    }

    return (
        <IconSelectorDialog
            description="Wähle ein Emoji, ein Lucide-Icon oder lade eine PNG- beziehungsweise SVG-Datei hoch."
            onOpenChange={onOpenChange}
            onSelectIcon={selectIcon}
            onUploadIcon={uploadIcon}
            open={open}
            preview={
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
                    <WorkspaceIcon className="size-8 text-foreground" workspace={workspace} />
                    <span className="font-medium">{workspace.name}</span>
                </div>
            }
            title="Workspace-Icon"
        />
    );
}
