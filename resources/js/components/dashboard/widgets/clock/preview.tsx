import type { TFunction } from 'i18next';
import { Clock3 } from 'lucide-react';

export function clockPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('clock'),
        icon: Clock3,
        description: tDash('clockHint'),
        preview: <span className="block text-center text-3xl font-semibold tabular-nums">10:24:36</span>,
    };
}
