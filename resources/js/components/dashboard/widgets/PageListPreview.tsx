import type { LucideIcon } from 'lucide-react';

export function PageListPreview({ icon: Icon, items }: { icon: LucideIcon; items: string[] }) {
    return (
        <div className="divide-y">
            {items.map((title) => (
                <div key={title} className="flex items-center gap-2 py-2">
                    <Icon className="size-4 text-muted-foreground" />
                    {title}
                </div>
            ))}
        </div>
    );
}
