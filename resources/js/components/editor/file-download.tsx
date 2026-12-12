import { Download, FileText } from 'lucide-react';
import { download } from '@/routes/articles/files';

export function FileDownload({
    workspace,
    article,
    fileId,
    name,
    size,
    url,
}: {
    workspace?: { slug: string };
    article?: { id: number };
    fileId: number;
    name: string;
    size?: number;
    url?: string;
}) {
    const valid = (url || (workspace && article)) && Number.isSafeInteger(fileId) && fileId > 0;
    if (!valid) return <p className="text-sm text-muted-foreground">Datei nicht verfügbar.</p>;
    return (
        <a
            href={
                url ?? (workspace && article ? download.url({ workspace, article, workspaceFile: fileId }) : undefined)
            }
            className="flex min-w-0 items-center gap-3 rounded-md border border-neutral-300 p-3 text-sm hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring dark:border-neutral-700"
            aria-label={`${name} herunterladen`}
        >
            <FileText aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{name}</span>
                {typeof size === 'number' && (
                    <span className="text-xs text-muted-foreground">
                        {size < 1024 * 1024
                            ? `${(size / 1024).toLocaleString('de-AT', { maximumFractionDigits: 1 })} KB`
                            : `${(size / (1024 * 1024)).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`}
                    </span>
                )}
            </span>
            <Download aria-hidden="true" className="size-4 shrink-0" />
        </a>
    );
}
