import { Database, FilePlus2, FileUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ArticleTreeItem } from '@/components/workspace/types';

export function TreeNodeCreateMenu({
    article,
    onCreateChild,
    onCreateChildCollection,
    onImport,
}: {
    article: ArticleTreeItem;
    onCreateChild: (article: ArticleTreeItem) => void;
    onCreateChildCollection: (article: ArticleTreeItem) => void;
    onImport: (article: ArticleTreeItem) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const [open, setOpen] = useState(false);
    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('tree.addUnder', { title: article.title })}
                        title={t('tree.add')}
                        className={`shrink-0 text-muted-foreground transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 ${open ? 'opacity-100' : 'opacity-0'}`}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                    />
                }
            >
                <Plus aria-hidden="true" className="mobile-nav:size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48" onClick={(event) => event.stopPropagation()}>
                <DropdownMenuItem onClick={() => window.setTimeout(() => onCreateChild(article), 0)}>
                    <FilePlus2 /> {article.type === 'collection' ? t('tree.element') : t('tree.document')}
                </DropdownMenuItem>
                {article.type === 'article' && (
                    <DropdownMenuItem onClick={() => window.setTimeout(() => onCreateChildCollection(article), 0)}>
                        <Database /> {t('navigation:actions.collection')}
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => window.setTimeout(() => onImport(article), 0)}>
                    <FileUp /> {t('import.action')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
