import type { TFunction } from 'i18next';
import { ArrowRightLeft, Binary } from 'lucide-react';

export function hexConverterPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('hexConverter'),
        icon: Binary,
        description: tDash('hexHint'),
        preview: (
            <div className="flex items-center justify-between gap-2 font-mono">
                <span className="flex-1 rounded border p-2">0xFF</span>
                <ArrowRightLeft className="size-4 text-muted-foreground" />
                <span className="flex-1 rounded border p-2">255</span>
            </div>
        ),
    };
}
