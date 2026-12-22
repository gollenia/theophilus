import type { TFunction } from 'i18next';
import { ChartColumn } from 'lucide-react';

export function chartPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('chart'),
        icon: ChartColumn,
        description: tDash('chartDescription'),
        preview: (
            <div>
                <strong>{tDash('monthly')}</strong>
                <div className="mt-3 flex h-16 items-end justify-around gap-2 border-b px-1">
                    {[35, 60, 45, 95, 72, 85].map((height) => (
                        <div
                            key={height}
                            className="w-full rounded-t-sm bg-sky-500/80"
                            style={{ height: `${height}%` }}
                        />
                    ))}
                </div>
                <div className="mt-1 flex justify-around text-[10px] text-muted-foreground">
                    {[tDash('jan'), tDash('feb'), tDash('mar'), tDash('apr'), tDash('may'), tDash('jun')].map(
                        (month) => (
                            <span key={month}>{month}</span>
                        ),
                    )}
                </div>
            </div>
        ),
    };
}
