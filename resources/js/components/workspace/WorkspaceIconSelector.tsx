import { router } from '@inertiajs/react';
import { useState } from 'react';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { update as updateWorkspaceIcon } from '@/routes/workspaces/icon';
import type { WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

interface WorkspaceIconSelectorProps {
    onOpenChange: (open: boolean) => void;
    open: boolean;
    workspace: WorkspaceSummary;
}

export function WorkspaceIconSelector({ onOpenChange, open, workspace }: WorkspaceIconSelectorProps) {
    const workspaceIconRoute = updateWorkspaceIcon(workspace);
    const [error, setError] = useState('');

    function selectIcon(iconType: 'emoji' | 'lucide', icon: string): void {
        setError('');
        router.put(
            workspaceIconRoute,
            { icon_type: iconType, icon },
            {
                onSuccess: () => onOpenChange(false),
                onError: (errors) => setError(errors.icon ?? 'Das Icon konnte nicht gespeichert werden.'),
                preserveScroll: true,
            },
        );
    }

    function uploadIcon(file: File): void {
        setError('');
        router.post(
            workspaceIconRoute.url,
            { icon_type: 'upload', icon_file: file, _method: 'PUT' },
            {
                forceFormData: true,
                onSuccess: () => onOpenChange(false),
                onError: (errors) => setError(errors.icon_file ?? 'Das Icon konnte nicht gespeichert werden.'),
                preserveScroll: true,
            },
        );
    }

    return (
        <IconSelectorDialog
            description="Wähle ein Emoji, ein Lucide-Icon oder lade eine PNG- beziehungsweise SVG-Datei hoch."
            error={error}
            onOpenChange={(next) => {
                if (!next) setError('');
                onOpenChange(next);
            }}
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
