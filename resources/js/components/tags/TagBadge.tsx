import { Tag as DefaultIcon, icons } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { colorStyle } from '@/lib/color-palette';
import type { Tag } from './tags';
export function TagBadge({ tag }: { tag: Tag }) {
    const emoji = tag.icon?.startsWith('emoji:');
    const Icon = tag.icon && Object.hasOwn(icons, tag.icon) ? icons[tag.icon as keyof typeof icons] : DefaultIcon;
    return (
        <Badge radius="full" className={`max-w-full shrink px-2 align-middle ${colorStyle(tag.color).icon}`}>
            {emoji ? <span aria-hidden>{tag.icon?.slice(6)}</span> : <Icon aria-hidden className="size-3.5 shrink-0" />}
            <span className="truncate">{tag.name}</span>
        </Badge>
    );
}
