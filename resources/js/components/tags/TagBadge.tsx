import { Tag as DefaultIcon, icons } from 'lucide-react';
import { colorStyle } from '@/lib/color-palette';
import type { Tag } from './tags';
export function TagBadge({ tag }: { tag: Tag }) {
    const emoji = tag.icon?.startsWith('emoji:');
    const Icon = tag.icon && Object.hasOwn(icons, tag.icon) ? icons[tag.icon as keyof typeof icons] : DefaultIcon;
    return (
        <span
            className={
                'inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 align-middle text-xs font-medium ' +
                colorStyle(tag.color).icon
            }
        >
            {emoji ? <span aria-hidden>{tag.icon?.slice(6)}</span> : <Icon aria-hidden className="size-3.5 shrink-0" />}
            <span className="truncate">{tag.name}</span>
        </span>
    );
}
