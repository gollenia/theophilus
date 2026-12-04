import { router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { show as showArticleIcon, update as updateArticleIcon } from '@/routes/articles/icon';

import { IconSelectorDialog } from './IconSelectorDialog';
import type { IconSelectorProps } from './types';

export function IconSelector({ article, workspace, cover = false }: IconSelectorProps & { cover?: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    const articleIconRoute = updateArticleIcon({ workspace, article });
    const articleIconUrl = showArticleIcon.url({ workspace, article });

    function selectIcon(iconType: 'emoji' | 'lucide', icon: string): void {
        router.put(
            articleIconRoute,
            { icon_type: iconType, icon },
            {
                onSuccess: () => setIsOpen(false),
                preserveScroll: true,
            },
        );
    }

    function uploadIcon(file: File): void {
        router.put(
            articleIconRoute,
            { icon_type: 'upload', icon_file: file },
            {
                forceFormData: true,
                onSuccess: () => setIsOpen(false),
                preserveScroll: true,
            },
        );
    }

    return (
        <IconSelectorDialog
            description="Wähle ein Emoji, ein Lucide-Icon oder lade eine PNG- beziehungsweise SVG-Datei hoch."
            onOpenChange={setIsOpen}
            onSelectIcon={selectIcon}
            onUploadIcon={uploadIcon}
            open={isOpen}
            title="Artikel-Icon"
            trigger={
                <Button
                    aria-label="Artikel-Icon bearbeiten"
                    className={
                        cover
                            ? 'size-16 rounded-xl text-white hover:bg-white/20 hover:text-white'
                            : 'size-16 rounded-xl'
                    }
                    size="icon"
                    variant="ghost"
                >
                    {article.icon || ['lucide', 'upload'].includes(article.icon_type ?? '') ? (
                        <ArticleIcon
                            article={article}
                            className={cover ? 'size-10 text-3xl text-white' : 'size-10 text-foreground text-3xl'}
                            uploadUrl={articleIconUrl}
                        />
                    ) : (
                        <Plus className={cover ? 'size-6 text-white' : 'size-6 text-muted-foreground'} />
                    )}
                </Button>
            }
        />
    );
}
