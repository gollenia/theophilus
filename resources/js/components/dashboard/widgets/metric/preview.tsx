import type { TFunction } from 'i18next';
import { Sigma } from 'lucide-react';

export function metricPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('metric'),
        icon: Sigma,
        description: tDash('metricHint'),
        preview: (
            <div className="space-y-1 text-center">
                <p className="text-muted-foreground">{tDash('hikes')}</p>
                <p className="text-3xl font-semibold tabular-nums">
                    248,5 <span className="text-base">km</span>
                </p>
                <p className="text-muted-foreground">{tDash('distance')}</p>
            </div>
        ),
    };
}
