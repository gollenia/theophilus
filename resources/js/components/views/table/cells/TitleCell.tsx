import { Link } from '@inertiajs/react';
import { Pencil, Trash2 } from 'lucide-react';

import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import type { CollectionEntry } from '../types';

export function TitleCell({
    entry,
    articleUrl,
    iconUrl,
    onEdit,
    onDelete,
}: {
    entry: CollectionEntry;
    articleUrl: string;
    iconUrl: string;
    onEdit?: () => void;
    onDelete?: () => void;
}) {
    const title = entry.title;
    return (
        <div className="flex h-full items-center gap-1">
            <ArticleIcon article={entry} uploadUrl={iconUrl} />
            <Link
                href={articleUrl}
                className="min-w-0 flex-1 truncate hover:underline"
                onClick={(event) => event.stopPropagation()}
            >
                {title || 'Unbenannt'}
            </Link>
            {onEdit && (
                <Button
                    type="button"
                    aria-label={`${title || 'Unbenannt'} umbenennen`}
                    title="Titel bearbeiten"
                    size="icon-xs"
                    variant="ghost"
                    onClick={(event) => {
                        event.stopPropagation();
                        onEdit();
                    }}
                    onDoubleClick={(event) => event.stopPropagation()}
                >
                    <Pencil />
                </Button>
            )}
            {onDelete && (
                <Button
                    type="button"
                    aria-label={`${title || 'Unbenannt'} löschen`}
                    title="Eintrag löschen"
                    size="icon-xs"
                    variant="ghost"
                    onClick={(event) => {
                        event.stopPropagation();
                        onDelete();
                    }}
                    onDoubleClick={(event) => event.stopPropagation()}
                >
                    <Trash2 />
                </Button>
            )}
        </div>
    );
}
