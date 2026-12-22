import type { TFunction } from 'i18next';
import { Hourglass } from 'lucide-react';

export function countdownPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('countdown'),
        icon: Hourglass,
        description: tDash('countdownHint'),
        preview: (
            <div className="space-y-3 text-center">
                <strong>{tDash('untilMeeting')}</strong>
                <div className="flex justify-center gap-4">
                    {[tDash('days'), tDash('hours'), tDash('minutes')].map((unit, i) => (
                        <div key={unit}>
                            <div className="text-2xl font-semibold tabular-nums">{['12', '04', '36'][i]}</div>
                            <span className="text-muted-foreground">{unit}</span>
                        </div>
                    ))}
                </div>
            </div>
        ),
    };
}
