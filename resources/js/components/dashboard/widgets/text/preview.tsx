import type { TFunction } from 'i18next';
import { Text } from 'lucide-react';

export function textPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('text'),
        icon: Text,
        description: tDash('textHint'),
        preview: (
            <div className="space-y-2">
                <strong>{tDash('thisWeek')}</strong>
                <p>{tDash('note')}</p>
            </div>
        ),
    };
}
