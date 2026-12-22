import { Download, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n';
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
    const { t: tEditor } = useTranslation('editor');
    const { decimal } = useFormatters();

    const valid = (url || (workspace && article)) && Number.isSafeInteger(fileId) && fileId > 0;
    if (!valid) return <p className="text-sm text-muted-foreground">{tEditor('fileUnavailable')}</p>;
    return (
        <a
            href={
                url ?? (workspace && article ? download.url({ workspace, article, workspaceFile: fileId }) : undefined)
            }
            className="flex min-w-0 items-center gap-3 rounded-md border border-neutral-300 p-3 text-sm hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring dark:border-neutral-700"
            aria-label={tEditor('downloadFile', { name })}
        >
            <FileText aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{name}</span>
                {typeof size === 'number' && (
                    <span className="text-xs text-muted-foreground">
                        {size < 1024 * 1024
                            ? `${decimal(size / 1024, 1)} KB`
                            : `${decimal(size / (1024 * 1024), 1)} MB`}
                    </span>
                )}
            </span>
            <Download aria-hidden="true" className="size-4 shrink-0" />
        </a>
    );
}
