import { Database, icons } from 'lucide-react';

export function CollectionIcon({
    icon,
    iconType,
    uploadUrl,
    className = 'size-4 shrink-0 text-stone-500',
}: {
    icon?: string | null;
    iconType?: string | null;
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
        return <img alt="" className={`${className} object-contain`} src={uploadUrl} />;
    const Icon = iconType === 'lucide' && icon && icon in icons ? icons[icon as keyof typeof icons] : Database;
    return <Icon aria-hidden="true" className={className} />;
}
