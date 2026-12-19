import { ArrowUpRight, FileSymlink, FileText } from 'lucide-react';

export const articlePreview = {
    label: 'Dokument verlinken',
    icon: FileSymlink,
    description: 'Verlinke ein bestimmtes Dokument für den schnellen Zugriff.',
    preview: (
        <div className="flex items-center gap-3">
            <FileText className="size-7 text-sky-600" />
            <div>
                <strong>Projektnotizen</strong>
                <p className="text-muted-foreground">Dokument</p>
            </div>
            <ArrowUpRight className="ml-auto size-4" />
        </div>
    ),
};
