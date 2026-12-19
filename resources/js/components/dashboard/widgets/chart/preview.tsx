import { ChartColumn } from 'lucide-react';

export const chartPreview = {
    label: 'Diagramm',
    icon: ChartColumn,
    description: 'Stelle Daten aus einer Sammlung als Diagramm dar.',
    preview: (
        <div>
            <strong>Einträge pro Monat</strong>
            <div className="mt-3 flex h-16 items-end justify-around gap-2 border-b px-1">
                {[35, 60, 45, 95, 72, 85].map((height) => (
                    <div key={height} className="w-full rounded-t-sm bg-sky-500/80" style={{ height: `${height}%` }} />
                ))}
            </div>
            <div className="mt-1 flex justify-around text-[10px] text-muted-foreground">
                {['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun'].map((month) => (
                    <span key={month}>{month}</span>
                ))}
            </div>
        </div>
    ),
};
