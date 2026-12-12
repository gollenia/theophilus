import { Link } from '@inertiajs/react';
import { Copy, ExternalLink, Link2, Pencil, PencilLine, Share2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ShareArticleDialog } from '@/components/article/ShareArticleDialog';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { FavoriteMenuItem } from '@/components/tree/FavoriteMenuItem';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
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
    workspace,
    onFavoriteError,
}: {
    entry: CollectionEntry;
    articleUrl: string;
    iconUrl: string;
    onEdit?: () => void;
    onDelete?: () => void;
    onIcon?: () => void;
    onCopy: () => void;
    onDuplicate?: () => void;
    workspace: { slug: string };
    onFavoriteError: () => void;
}) {
    const [shareOpen, setShareOpen] = useState(false);
    return (
        <>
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
                    <FavoriteMenuItem workspace={workspace} article={entry} onError={onFavoriteError} />
                    <ContextMenuSeparator />
                    <ContextMenuItem render={<Link href={articleUrl} />}>
                        <ExternalLink /> Öffnen
                    </ContextMenuItem>
                    {onEdit && (
                        <ContextMenuItem onClick={() => window.setTimeout(onEdit, 0)}>
                            <Pencil /> Umbenennen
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
                    {onEdit && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => setShareOpen(true), 0)}>
                            <Share2 /> Teilen
                        </ContextMenuItem>
                    )}
                    {(onDuplicate || onDelete) && <ContextMenuSeparator />}
                    {onDuplicate && (
                        <ContextMenuItem onClick={onDuplicate}>
                            <Copy /> Duplizieren
                        </ContextMenuItem>
                    )}
                    {onDelete && (
                        <ContextMenuItem variant="destructive" onClick={() => window.setTimeout(onDelete, 0)}>
                            <Trash2 /> Löschen
                        </ContextMenuItem>
                    )}
                </ContextMenuContent>
            </ContextMenu>
            {shareOpen && <ShareArticleDialog workspace={workspace} article={entry} open onOpenChange={setShareOpen} />}
        </>
    );
}
