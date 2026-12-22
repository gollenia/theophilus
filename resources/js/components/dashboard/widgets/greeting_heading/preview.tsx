import type { TFunction } from 'i18next';
import { Hand } from 'lucide-react';

export function greetingHeadingPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('greeting'),
        icon: Hand,
        description: tDash('greetingHint'),
        preview: <strong className="block text-lg">{tDash('morning')}</strong>,
    };
}
