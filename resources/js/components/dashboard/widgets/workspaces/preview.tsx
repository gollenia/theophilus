import type { TFunction } from 'i18next';
import { BookOpen, FolderOpen, Layers } from 'lucide-react';

export function workspacesPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('workspaces'),
        icon: Layers,
        description: tDash('workspaceHint'),
        preview: (
            <div className="grid grid-cols-2 gap-2">
                {[FolderOpen, BookOpen].map((Icon, i) => (
                    <div key={i === 0 ? 'project' : 'library'} className="rounded-lg border p-3">
                        <Icon className={i === 0 ? 'mb-3 size-5 text-sky-600' : 'mb-3 size-5 text-amber-600'} />
                        {i === 0 ? tDash('projects') : tDash('library')}
                    </div>
                ))}
            </div>
        ),
    };
}
