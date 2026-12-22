import type { TFunction } from 'i18next';
import { BookOpen } from 'lucide-react';
export function biblePreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('bible'),
        icon: BookOpen,
        description: tDash('bibleHint'),
        preview: (
            <div className="space-y-3">
                <BookOpen className="size-4 text-sky-600" />
                <div className="space-y-2">
                    <div className="h-1.5 rounded bg-foreground/30" />
                    <div className="h-1.5 w-5/6 rounded bg-foreground/30" />
                    <div className="h-1.5 w-2/3 rounded bg-foreground/30" />
                </div>
                <p className="text-right text-muted-foreground">{tDash('john')}</p>
            </div>
        ),
    };
}
