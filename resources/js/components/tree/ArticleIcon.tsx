import { FileText, icons, type LucideIcon } from 'lucide-react';
import type { ArticleTreeItem } from '@/components/workspace/types';
import { colorPalette, colorStyle } from '@/lib/color-palette';

interface ArticleIconProps {
    article: Pick<ArticleTreeItem, 'icon' | 'icon_type' | 'icon_color'>;
    className?: string;
    uploadUrl?: string;
    loading?: 'lazy' | 'eager';
    fallbackIcon?: LucideIcon;
}

const ArticleIcon = ({
    article,
    className,
    uploadUrl,
    loading = 'lazy',
    fallbackIcon = FileText,
}: ArticleIconProps) => {
    if (article.icon_type === 'emoji' && article.icon) {
        return (
            <span
                aria-hidden="true"
                className={className ?? 'flex size-4 shrink-0 items-center justify-center text-sm'}
            >
                {article.icon}
            </span>
        );
    }

    if (article.icon_type === 'upload' && uploadUrl) {
        return (
            <img alt="" className={className ?? 'size-4 shrink-0 object-contain'} src={uploadUrl} loading={loading} />
        );
    }

    const Icon =
        article.icon_type === 'lucide' && article.icon && Object.hasOwn(icons, article.icon)
            ? icons[article.icon as keyof typeof icons]
            : fallbackIcon;

    const color = article.icon_color;
    if (article.icon_type === 'lucide' && color && color !== 'default' && Object.hasOwn(colorPalette, color)) {
        return (
            <span aria-hidden="true" className={className ?? 'size-4 shrink-0'}>
                <span
                    className={`flex size-full scale-125 items-center justify-center rounded-[24%] ${colorStyle(color).icon}`}
                >
                    <Icon className="size-[72%]" />
                </span>
            </span>
        );
    }

    return <Icon aria-hidden="true" className={className ?? 'size-4 shrink-0 text-muted-foreground'} />;
};

export default ArticleIcon;
