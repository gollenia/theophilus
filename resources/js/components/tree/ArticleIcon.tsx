import { FileText, icons } from 'lucide-react';
import type { ArticleTreeItem } from '@/components/workspace/types';

interface ArticleIconProps {
    article: Pick<ArticleTreeItem, 'icon' | 'icon_type'>;
    className?: string;
    uploadUrl?: string;
    loading?: 'lazy' | 'eager';
}

const ArticleIcon = ({ article, className, uploadUrl, loading }: ArticleIconProps) => {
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
        article.icon_type === 'lucide' && article.icon && article.icon in icons
            ? icons[article.icon as keyof typeof icons]
            : FileText;

    return <Icon aria-hidden="true" className={className ?? 'size-4 shrink-0 text-muted-foreground'} />;
};

export default ArticleIcon;
