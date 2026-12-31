import { Database } from 'lucide-react';
import ArticleIcon from '@/components/tree/ArticleIcon';

export function CollectionIcon({
    icon,
    iconType,
    iconColor,
    uploadUrl,
    className = 'size-4 shrink-0 text-stone-500',
}: {
    icon?: string | null;
    iconType?: string | null;
    iconColor?: string | null;
    uploadUrl?: string;
    className?: string;
}) {
    if (iconType === 'emoji' && icon)
        return (
            <span aria-hidden="true" className={`${className} flex items-center justify-center`}>
                {icon}
            </span>
        );
    if (iconType === 'upload' && uploadUrl)
        return <img loading="lazy" alt="" className={`${className} object-contain`} src={uploadUrl} />;
    return (
        <ArticleIcon
            article={{ icon, icon_type: iconType, icon_color: iconColor }}
            fallbackIcon={Database}
            className={className}
        />
    );
}
