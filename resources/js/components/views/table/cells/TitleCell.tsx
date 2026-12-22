import { Link } from '@inertiajs/react';
import { Copy, ExternalLink, Link2, Pencil, PencilLine, Share2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tView } = useTranslation('collections');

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
                        {entry.title || tView('unnamed')}
                    </Link>
                </ContextMenuTrigger>
                <ContextMenuContent>
                    <FavoriteMenuItem workspace={workspace} article={entry} onError={onFavoriteError} />
                    <ContextMenuSeparator />
                    <ContextMenuItem render={<Link href={articleUrl} />}>
                        <ExternalLink /> {tView('open')}
                    </ContextMenuItem>
                    {onEdit && (
                        <ContextMenuItem onClick={() => window.setTimeout(onEdit, 0)}>
                            <Pencil /> {tView('rename')}
                        </ContextMenuItem>
                    )}
                    {onIcon && (
                        <ContextMenuItem onClick={() => window.setTimeout(onIcon, 0)}>
                            <PencilLine /> {tView('changeIcon')}
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem onClick={onCopy}>
                        <Link2 /> {tView('copyLink')}
                    </ContextMenuItem>
                    {onEdit && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => setShareOpen(true), 0)}>
                            <Share2 /> {tView('share')}
                        </ContextMenuItem>
                    )}
                    {(onDuplicate || onDelete) && <ContextMenuSeparator />}
                    {onDuplicate && (
                        <ContextMenuItem onClick={onDuplicate}>
                            <Copy /> {tView('duplicate')}
                        </ContextMenuItem>
                    )}
                    {onDelete && (
                        <ContextMenuItem variant="destructive" onClick={() => window.setTimeout(onDelete, 0)}>
                            <Trash2 /> {tView('delete')}
                        </ContextMenuItem>
                    )}
                </ContextMenuContent>
            </ContextMenu>
            {shareOpen && <ShareArticleDialog workspace={workspace} article={entry} open onOpenChange={setShareOpen} />}
        </>
    );
}
