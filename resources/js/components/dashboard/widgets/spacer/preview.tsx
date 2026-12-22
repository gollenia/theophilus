import type { TFunction } from 'i18next';
import { MoveVertical, Space } from 'lucide-react';

export function spacerPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('space'),
        icon: Space,
        description: tDash('spaceHint'),
        preview: (
            <div className="flex h-16 items-center justify-center rounded border border-dashed border-muted-foreground/60">
                <MoveVertical className="size-5 text-muted-foreground" />
            </div>
        ),
    };
}
