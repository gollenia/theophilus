import { router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { show as showArticleIcon, update as updateArticleIcon } from '@/routes/articles/icon';

import { IconSelectorDialog } from './IconSelectorDialog';
import type { IconSelectorProps } from './types';

export function IconSelector({
    article,
    workspace,
    cover = false,
    open,
    onOpenChange,
    showTrigger = true,
}: IconSelectorProps & {
    cover?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    showTrigger?: boolean;
}) {
    const { t } = useTranslation('common');
    const [internalOpen, setInternalOpen] = useState(false);
    const [error, setError] = useState('');
    const isOpen = open ?? internalOpen;
    function setIsOpen(next: boolean): void {
        setInternalOpen(next);
        onOpenChange?.(next);
        if (!next) setError('');
    }
    const articleIconRoute = updateArticleIcon({ workspace, article });
    const articleIconUrl = showArticleIcon.url({ workspace, article });

    function selectIcon(iconType: 'emoji' | 'lucide', icon: string, color?: string | null): void {
        setError('');
        router.put(
            articleIconRoute,
            { icon_type: iconType, icon, icon_color: color ?? null },
            {
                onSuccess: () => setIsOpen(false),
                onError: (errors) => setError(errors.icon ?? t('icon.saveError')),
                preserveScroll: true,
            },
        );
    }

    function uploadIcon(file: File): void {
        setError('');
        router.post(
            articleIconRoute.url,
            { icon_type: 'upload', icon_file: file, _method: 'PUT' },
            {
                forceFormData: true,
                onSuccess: () => setIsOpen(false),
                onError: (errors) => setError(errors.icon_file ?? t('icon.saveError')),
                preserveScroll: true,
            },
        );
    }

    return (
        <IconSelectorDialog
            description={t('icon.description')}
            error={error}
            onOpenChange={setIsOpen}
            onSelectIcon={selectIcon}
            onUploadIcon={uploadIcon}
            enableColor
            currentIcon={article.icon_type === 'lucide' ? article.icon : null}
            initialColor={article.icon_color}
            open={isOpen}
            title={t('icon.title')}
            trigger={
                showTrigger ? (
                    <Button
                        aria-label={t('icon.edit')}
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
                ) : undefined
            }
        />
    );
}
