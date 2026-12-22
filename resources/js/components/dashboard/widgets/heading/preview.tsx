import type { TFunction } from 'i18next';
import { Heading } from 'lucide-react';

export function headingPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('heading'),
        icon: Heading,
        description: tDash('headingHint'),
        preview: <strong className="block text-lg">{tDash('myProjects')}</strong>,
    };
}
