import { resolvePropValue } from '@json-render/core';
import { type BaseComponentProps, useStateStore } from '@json-render/react';
import { useTranslation } from 'react-i18next';
import { defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import { DashboardChart } from '@/components/dashboard/widgets/chart/DashboardChart';
import { DashboardGaugeChart } from '@/components/dashboard/widgets/chart/DashboardGaugeChart';
import { interactiveExpression, interactiveFunctions } from '@/components/editor/interactive-expressions';

type Point = { id: string; x: number | null; y: number | null };
export function InteractiveScatter({ props }: BaseComponentProps<{ label: string; points: Point[] }>) {
    const { t: tEditor } = useTranslation('editor');

    const points = props.points.filter(
        (point): point is { id: string; x: number; y: number } =>
            typeof point.x === 'number' &&
            Number.isFinite(point.x) &&
            typeof point.y === 'number' &&
            Number.isFinite(point.y),
    );
    if (points.length !== props.points.length)
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {tEditor('couldNotCalculateTheChartValues')}
            </p>
        );
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const minX = Math.min(...xs),
        maxX = Math.max(...xs),
        minY = Math.min(...ys),
        maxY = Math.max(...ys);
    const mapX = (value: number) => 35 + (maxX === minX ? 0.5 : (value - minX) / (maxX - minX)) * 330;
    const mapY = (value: number) => 200 - (maxY === minY ? 0.5 : (value - minY) / (maxY - minY)) * 170;
    return (
        <figure className="space-y-2">
            <figcaption className="text-sm font-medium">{props.label}</figcaption>
            <svg role="img" aria-label={props.label} viewBox="0 0 400 240" className="h-auto w-full max-w-2xl">
                <path d="M35 20V200H365" fill="none" stroke="currentColor" strokeOpacity="0.4" />
                {points.map((point) => (
                    <circle key={point.id} cx={mapX(point.x)} cy={mapY(point.y)} r="4" className="fill-blue-500">
                        <title>{`${point.x}, ${point.y}`}</title>
                    </circle>
                ))}
                <text x="35" y="220" className="fill-muted-foreground text-[10px]">
                    {minX}
                </text>
                <text x="365" y="220" textAnchor="end" className="fill-muted-foreground text-[10px]">
                    {maxX}
                </text>
                <text x="30" y="25" textAnchor="end" className="fill-muted-foreground text-[10px]">
                    {maxY}
                </text>
                <text x="30" y="200" textAnchor="end" className="fill-muted-foreground text-[10px]">
                    {minY}
                </text>
            </svg>
        </figure>
    );
}

export function InteractiveFunctionGraph({
    props,
}: BaseComponentProps<{ label: string; min: number; max: number; expression: string }>) {
    const { t: tEditor } = useTranslation('editor');

    const { state } = useStateStore();
    let expression: unknown;
    try {
        expression = JSON.parse(props.expression);
    } catch {
        return <p role="alert">{tEditor('invalidFunction')}</p>;
    }
    const parsed = interactiveExpression.safeParse(expression);
    if (!parsed.success) return <p role="alert">{tEditor('invalidFunction')}</p>;
    const data = Array.from({ length: 81 }, (_, index) => {
        const x = props.min + ((props.max - props.min) * index) / 80;
        return {
            name: String(Number(x.toPrecision(4))),
            series0: resolvePropValue(parsed.data, { stateModel: { ...state, x }, functions: interactiveFunctions }),
        };
    });
    if (data.some((point) => typeof point.series0 !== 'number' || !Number.isFinite(point.series0))) {
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {tEditor('theFunctionIsUndefinedInParts')}
            </p>
        );
    }
    const settings = { ...defaultChartSettings, chart_type: 'line' as const, show_legend: false };
    return (
        <figure className="space-y-2">
            <figcaption className="text-sm font-medium">{props.label}</figcaption>
            <div className="flex h-64 min-w-0 flex-col">
                <DashboardChart data={data as { name: string; series0: number }[]} settings={settings} />
            </div>
        </figure>
    );
}

export function InteractiveGauge({ props }: BaseComponentProps<{ label: string; value: number | null; max: number }>) {
    const { t: tEditor } = useTranslation('editor');

    if (typeof props.value !== 'number' || !Number.isFinite(props.value)) {
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {props.label}: –
            </p>
        );
    }
    const settings = {
        ...defaultChartSettings,
        chart_type: 'gauge' as const,
        gauge_max: props.max,
        series: [{ ...defaultChartSettings.series[0], label: props.label }],
    };
    return (
        <figure
            aria-label={tEditor('rangeLabel', { label: props.label, value: props.value, max: props.max })}
            className="flex h-64 min-w-0 flex-col"
        >
            <DashboardGaugeChart settings={settings} value={props.value} />
        </figure>
    );
}
