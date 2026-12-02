import { ExternalLink, Trash2 } from 'lucide-react';

import ArticleIcon from '@/components/tree/ArticleIcon';
import type { CollectionEntry } from '../types';
import { Button } from '@/components/ui/button';

export function TitleCell({
    entry,
    articleUrl,
    iconUrl,
    onDelete,
}: {
    entry: CollectionEntry;
    articleUrl: string;
    iconUrl: string;
    onDelete?: () => void;
}) {
    const title = entry.title;
    return (
        <div className="flex h-full items-center gap-1">
            <ArticleIcon article={entry} uploadUrl={iconUrl} />
            <span className="min-w-0 flex-1 truncate">{title || 'Unbenannt'}</span>
            <Button
                aria-label="Eintrag öffnen"
                nativeButton={false}
                render={<a href={articleUrl} />}
                size="icon-xs"
                variant="ghost"
            >
                <ExternalLink />
            </Button>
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
