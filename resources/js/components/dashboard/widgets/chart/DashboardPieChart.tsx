import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartLegend, PieCenter, PieChart, PieSlice } from '@/components/ui/charts';
import { useFormatters } from '@/i18n';
import { chartColors } from './ChartLegend';
import type { ChartSettings } from './chartData';

export function DashboardPieChart({
    data,
    settings,
}: {
    data: Record<string, string | number>[];
    settings: ChartSettings;
}) {
    const { region } = useFormatters();
    const { t: tDash } = useTranslation('dashboard');
    const container = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState(0);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const slices = data
        .filter((point) => Number(point.series0) > 0)
        .map((point, index) => ({
            label: String(point.name),
            value: Number(point.series0),
            color: chartColors[index % chartColors.length],
        }));

    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) =>
            setSize(Math.floor(Math.min(entry.contentRect.width, entry.contentRect.height))),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="@container h-0 min-h-0 w-full flex-1 overflow-hidden">
            <div
                className={`grid h-full min-h-0 gap-2 ${settings.show_legend ? 'grid-rows-[minmax(0,1fr)_minmax(0,35%)] @md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @md:grid-rows-1' : 'grid-rows-1'}`}
            >
                <div
                    ref={container}
                    className="relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden"
                >
                    {size > 0 && (
                        <PieChart
                            ariaLabel={tDash('pieChart')}
                            data={slices}
                            size={size}
                            innerRadius={Math.max(1, size * 0.27)}
                            hoveredIndex={hoveredIndex}
                            onHoverChange={setHoveredIndex}
                        >
                            {slices.map((slice, index) => (
                                <PieSlice key={slice.label} index={index} hoverEffect="translate" />
                            ))}
                            <PieCenter defaultLabel={tDash('total')} formatOptions={{ maximumFractionDigits: 2 }} />
                        </PieChart>
                    )}
                </div>
                {settings.show_legend && (
                    <ChartLegend
                        items={slices}
                        hoveredIndex={hoveredIndex}
                        onHover={setHoveredIndex}
                        formatValue={(value) => value.toLocaleString(region)}
                        className="min-h-0 min-w-0 overflow-y-auto"
                    />
                )}
            </div>
        </div>
    );
}
