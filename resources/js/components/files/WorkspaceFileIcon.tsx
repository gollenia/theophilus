import { FileIcon } from '@untitledui/file-icons';

const supportedExtensions = new Set([
    'csv',
    'doc',
    'docx',
    'json',
    'mp3',
    'mp4',
    'pdf',
    'ppt',
    'pptx',
    'rar',
    'txt',
    'wav',
    'xls',
    'xlsx',
    'xml',
    'zip',
]);

function iconType(name: string): string {
    const extension = name.includes('.') ? name.split('.').pop()?.toLowerCase() : '';
    if (!extension) return 'document';
    if (supportedExtensions.has(extension)) return extension;
    if (['gpx', 'kml'].includes(extension)) return 'code';
    if (['ods', 'tsv'].includes(extension)) return 'spreadsheets';
    if (['ogg', 'm4a'].includes(extension)) return 'audio';
    if (['webm', 'mov'].includes(extension)) return 'video';
    return 'document';
}

export function WorkspaceFileIcon({ name }: { name: string }) {
    const type = iconType(name);
    return (
        <span className="shrink-0" aria-hidden="true">
            <FileIcon type={type} size={28} className="dark:hidden" />
            <FileIcon type={type} size={28} theme="dark" className="hidden dark:block" />
        </span>
    );
}
