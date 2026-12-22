import type { TFunction } from 'i18next';
import { CloudSun } from 'lucide-react';

export function weatherPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('weather'),
        icon: CloudSun,
        description: tDash('weatherHint'),
        preview: (
            <div className="flex items-center justify-between gap-4">
                <div>
                    <span className="text-muted-foreground">{tDash('vienna')}</span>
                    <div className="text-3xl font-semibold">18°</div>
                </div>
                <CloudSun className="size-10 text-sky-500" />
            </div>
        ),
    };
}
