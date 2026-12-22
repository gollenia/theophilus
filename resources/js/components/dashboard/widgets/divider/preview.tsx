import type { TFunction } from 'i18next';
import { Minus } from 'lucide-react';

export function dividerPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('divider'),
        icon: Minus,
        description: tDash('dividerHint'),
        preview: <div className="border-t border-foreground/50" />,
    };
}
