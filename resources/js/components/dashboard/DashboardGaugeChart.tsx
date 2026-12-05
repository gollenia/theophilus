import { useEffect, useRef, useState } from 'react';
import { Gauge } from '@/components/ui/charts';
import type { ChartSettings } from './chartData';

export function DashboardGaugeChart({ value, settings }: { value: number; settings: ChartSettings }) {
    const container = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const max = settings.gauge_max ?? 100;
    const percent = Math.max(0, Math.min(100, (value / max) * 100));
    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) =>
            setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) }),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    return (
        <div ref={container} className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            {size.width > 0 && size.height > 0 && (
                <Gauge
                    ariaLabel={`${settings.series[0]?.label || 'Wert'}: ${value} von ${max}`}
                    value={percent}
                    centerValue={value}
                    formatOptions={{ maximumFractionDigits: 2 }}
                    defaultLabel={settings.series[0]?.label || 'Wert'}
                    activeFill="#2563eb"
                    width={size.width}
                    height={size.height}
                    minWidth={0}
                />
            )}
        </div>
    );
}
