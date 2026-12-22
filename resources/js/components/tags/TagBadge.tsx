import { cn } from 'cn';
import { Tag as DefaultIcon, icons } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { colorStyle } from '@/lib/color-palette';
import type { Tag } from './tags';
export function TagIcon({ tag }: { tag: Tag }) {
    const emoji = tag.icon?.startsWith('emoji:');
    const Icon = tag.icon && Object.hasOwn(icons, tag.icon) ? icons[tag.icon as keyof typeof icons] : DefaultIcon;
    return emoji ? <span aria-hidden>{tag.icon?.slice(6)}</span> : <Icon aria-hidden className="size-3.5 shrink-0" />;
}

export function TagBadge({ tag, prominent = false }: { tag: Tag; prominent?: boolean }) {
    return (
        <Badge
            radius="full"
            className={cn(
                'max-w-full shrink px-2 align-middle',
                colorStyle(tag.color).icon,
                prominent && 'max-md:h-9 max-md:gap-1.5 max-md:px-3 max-md:text-sm max-md:[&_svg]:size-4',
            )}
        >
            <TagIcon tag={tag} />
            <span className="truncate">{tag.name}</span>
        </Badge>
    );
}
