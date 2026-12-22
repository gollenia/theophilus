import type { TFunction } from 'i18next';
import { ArrowUpRight, FileSymlink, FileText } from 'lucide-react';

export function articlePreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('linkDocument'),
        icon: FileSymlink,
        description: tDash('documentHint'),
        preview: (
            <div className="flex items-center gap-3">
                <FileText className="size-7 text-sky-600" />
                <div>
                    <strong>{tDash('projectNotes')}</strong>
                    <p className="text-muted-foreground">{tDash('document')}</p>
                </div>
                <ArrowUpRight className="ml-auto size-4" />
            </div>
        ),
    };
}
