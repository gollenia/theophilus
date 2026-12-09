import { Link } from '@inertiajs/react';
import { Copy, ExternalLink, Link2, Pencil, PencilLine, Sparkles, Trash2 } from 'lucide-react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import type { CollectionEntry } from '../types';

export function TitleCell({
    entry,
    articleUrl,
    iconUrl,
    onEdit,
    onDelete,
    onIcon,
    onCopy,
    onDuplicate,
    onSmooth,
}: {
    entry: CollectionEntry;
    articleUrl: string;
    iconUrl: string;
    onEdit?: () => void;
    onDelete?: () => void;
    onIcon?: () => void;
    onCopy: () => void;
    onDuplicate?: () => void;
    onSmooth?: () => void;
}) {
    return (
        <ContextMenu>
            <ContextMenuTrigger className="flex h-full min-w-0 items-center gap-1">
                <ArticleIcon article={entry} uploadUrl={iconUrl} />
                <Link
                    href={articleUrl}
                    className="min-w-0 flex-1 truncate hover:underline"
                    onClick={(event) => event.stopPropagation()}
                >
                    {entry.title || 'Unbenannt'}
                </Link>
            </ContextMenuTrigger>
            <ContextMenuContent>
                <ContextMenuItem render={<Link href={articleUrl} />}>
                    <ExternalLink /> Öffnen
                </ContextMenuItem>
                {onSmooth && (
                    <ContextMenuItem onClick={onSmooth}>
                        <Sparkles /> Text glätten
                    </ContextMenuItem>
                )}
                {onEdit && (
                    <ContextMenuItem onClick={() => window.setTimeout(onEdit, 0)}>
                        <Pencil /> Umbenennen
                    </ContextMenuItem>
                )}
                {onDelete && (
                    <ContextMenuItem variant="destructive" onClick={() => window.setTimeout(onDelete, 0)}>
                        <Trash2 /> Löschen
                    </ContextMenuItem>
                )}
                {onIcon && (
                    <ContextMenuItem onClick={() => window.setTimeout(onIcon, 0)}>
                        <PencilLine /> Icon ändern
                    </ContextMenuItem>
                )}
                <ContextMenuItem onClick={onCopy}>
                    <Link2 /> Link kopieren
                </ContextMenuItem>
                {onDuplicate && (
                    <ContextMenuItem onClick={onDuplicate}>
                        <Copy /> Duplizieren
                    </ContextMenuItem>
                )}
            </ContextMenuContent>
        </ContextMenu>
    );
}
