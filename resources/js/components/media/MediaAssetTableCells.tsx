import type { ReactNode } from 'react';
import { folderPath, type MediaFolder } from '@/components/media/FolderTree';
import type { MediaAsset } from '@/components/media/MediaAssetCard';

function formatSize(size: number | null): string {
    if (size === null) return '–';
    if (size < 1024) return `${size} B`;
    if (size < 1048576) return `${(size / 1024).toLocaleString('de-AT', { maximumFractionDigits: 1 })} KB`;
    return `${(size / 1048576).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`;
}

export function MediaAssetTableCells({
    asset,
    folders,
    image,
    actions,
    onOpen,
    onUsage,
}: {
    asset: MediaAsset;
    folders: MediaFolder[];
    image: ReactNode;
    actions: ReactNode;
    onOpen: () => void;
    onUsage: () => void;
}) {
    const folder = folderPath(folders, asset.folder_id);
    return (
        <>
            <td className="px-3 py-2">
                <button
                    type="button"
                    className="flex items-center gap-3 text-left hover:underline"
                    onClick={onOpen}
                    draggable={false}
                >
                    {image}
                    <span className="max-w-64 truncate font-medium" title={asset.name}>
                        {asset.name}
                    </span>
                </button>
            </td>
            <td className="max-w-48 truncate px-3 py-2 text-muted-foreground" title={folder}>
                {folder}
            </td>
            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{asset.mime_type ?? '–'}</td>
            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{formatSize(asset.size)}</td>
            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                {asset.created_at ? new Date(asset.created_at).toLocaleDateString('de-AT') : '–'}
            </td>
            <td className="whitespace-nowrap px-3 py-2">
                {asset.usages.length > 0 ? (
                    <button
                        type="button"
                        onClick={onUsage}
                        className="text-muted-foreground hover:underline"
                        aria-label={`${asset.usages.length} Verwendungen anzeigen`}
                    >
                        {asset.usages.length}
                    </button>
                ) : (
                    <span className="text-muted-foreground">–</span>
                )}
            </td>
            <td className="px-2 py-2 text-right">{actions}</td>
        </>
    );
}
