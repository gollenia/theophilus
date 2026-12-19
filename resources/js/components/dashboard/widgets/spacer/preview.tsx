import { MoveVertical, Space } from 'lucide-react';

export const spacerPreview = {
    label: 'Abstand',
    icon: Space,
    description: 'Lasse gezielt Platz zwischen deinen Widgets.',
    preview: (
        <div className="flex h-16 items-center justify-center rounded border border-dashed border-muted-foreground/60">
            <MoveVertical className="size-5 text-muted-foreground" />
        </div>
    ),
};
