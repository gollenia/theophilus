import { ChartArea, ChartColumn, ChartLine, ChartPie, Gauge, Plus } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from '@/components/views/table/types';
import { ChartChoice } from './ChartChoice';
import { ChartFilterEditor } from './ChartFilterEditor';
import { chartColors } from './ChartLegend';
import type { ChartSettings } from './chartData';
import { PieChartEditor } from './PieChartEditor';

export function ChartSettingsEditor({
    settings,
    properties,
    onChange,
}: {
    settings: ChartSettings;
    properties: CollectionProperty[];
    onChange: (settings: ChartSettings) => void;
}) {
    const fieldId = useId();
    const category = properties.find((property) => property.id === settings.category.property_id);
    const numeric = properties.filter((property) => property.type === 'number' || property.type === 'formula');
    const updateSeries = (index: number, patch: Partial<ChartSettings['series'][number]>) =>
        onChange({
            ...settings,
            series: settings.series.map((series, i) => (i === index ? { ...series, ...patch } : series)),
        });
    return (
        <div className="flex flex-col gap-6">
            <fieldset className="flex flex-col gap-3">
                <legend className="text-sm font-medium text-muted-foreground">Diagrammtyp</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(
                        [
                            { value: 'bar', label: 'Säulen', icon: ChartColumn },
                            { value: 'line', label: 'Linien', icon: ChartLine },
                            { value: 'area', label: 'Flächen', icon: ChartArea },
                            { value: 'pie', label: 'Kreis', icon: ChartPie },
                            { value: 'gauge', label: 'Gauge', icon: Gauge },
                        ] as const
                    ).map(({ value, label, icon: Icon }) => (
                        <Button
                            key={value}
                            type="button"
                            variant="outline"
                            aria-pressed={settings.chart_type === value}
                            className={`h-auto min-h-20 flex-col gap-2 py-3 ${settings.chart_type === value ? 'border-primary bg-accent ring-1 ring-primary' : 'bg-muted/40'}`}
                            onClick={() => onChange({ ...settings, chart_type: value })}
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            <span>{label}</span>
                        </Button>
                    ))}
                </div>
            </fieldset>
            {settings.chart_type === 'pie' && (
                <PieChartEditor settings={settings} properties={properties} onChange={onChange} />
            )}
            {settings.chart_type !== 'gauge' &&
                (settings.chart_type !== 'pie' || !settings.pie || settings.pie.mode === 'property') && (
                    <section className="flex flex-col gap-3">
                        <h3 className="text-sm font-medium text-muted-foreground">
                            {settings.chart_type === 'pie' ? 'Aufteilen nach' : 'Einträge gruppieren'}
                        </h3>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <ChartChoice
                                label="Gruppieren nach"
                                value={String(settings.category.property_id ?? 'title')}
                                options={[
                                    { value: 'title', label: 'Seitentitel' },
                                    ...properties
                                        .filter((property) =>
                                            ['text', 'select', 'boolean', 'date', 'number'].includes(property.type),
                                        )
                                        .map((property) => ({ value: String(property.id), label: property.name })),
                                ]}
                                onChange={(value) =>
                                    onChange({
                                        ...settings,
                                        category: {
                                            property_id: value === 'title' ? null : Number(value),
                                            date_interval: null,
                                        },
                                    })
                                }
                            />
                            {category?.type === 'date' && (
                                <ChartChoice
                                    label="Datumsintervall"
                                    value={settings.category.date_interval ?? 'day'}
                                    options={[
                                        { value: 'day', label: 'Tag' },
                                        { value: 'month', label: 'Monat' },
                                        { value: 'year', label: 'Jahr' },
                                    ]}
                                    onChange={(value) =>
                                        onChange({
                                            ...settings,
                                            category: {
                                                ...settings.category,
                                                date_interval: value as 'day' | 'month' | 'year',
                                            },
                                        })
                                    }
                                />
                            )}
                        </div>
                    </section>
                )}
            {(settings.chart_type !== 'pie' || !settings.pie || settings.pie.mode === 'property') && (
                <section className="flex flex-col gap-3 border-t pt-5">
                    <h3 className="text-sm font-medium text-muted-foreground">
                        {settings.chart_type === 'pie' ? 'Wert pro Tortenstück' : 'Was soll dargestellt werden?'}
                    </h3>
                    {settings.chart_type === 'pie' && (
                        <p className="text-xs text-muted-foreground">
                            Das Kreisdiagramm zeigt die erste Datenreihe und berücksichtigt nur positive Werte.
                        </p>
                    )}
                    {(['pie', 'gauge'].includes(settings.chart_type)
                        ? settings.series.slice(0, 1)
                        : settings.series
                    ).map((series, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: Series have no persistent identifier and are edited in place.
                        <div key={`${index}-${series.property_id}`} className="grid gap-3 rounded-lg border p-4">
                            <div className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: chartColors[index % chartColors.length] }}
                                />
                                <Input
                                    aria-label={`Beschriftung Reihe ${index + 1}`}
                                    placeholder={`Datenreihe ${index + 1}`}
                                    value={series.label ?? ''}
                                    maxLength={100}
                                    onChange={(event) => updateSeries(index, { label: event.target.value })}
                                />
                            </div>
                            <ChartChoice
                                label={`Berechnung ${index + 1}`}
                                value={series.aggregation}
                                options={[
                                    { value: 'count', label: 'Anzahl' },
                                    ...(numeric.length
                                        ? [
                                              { value: 'sum', label: 'Summe' },
                                              { value: 'avg', label: 'Durchschnitt' },
                                              { value: 'min', label: 'Minimum' },
                                              { value: 'max', label: 'Maximum' },
                                          ]
                                        : []),
                                ]}
                                onChange={(value) =>
                                    updateSeries(index, {
                                        aggregation: value as typeof series.aggregation,
                                        property_id: value === 'count' ? null : (numeric[0]?.id ?? null),
                                        filters: value === 'count' ? (series.filters ?? []) : [],
                                    })
                                }
                            />
                            {series.aggregation !== 'count' && (
                                <ChartChoice
                                    label={`Wert ${index + 1}`}
                                    value={String(series.property_id ?? '')}
                                    options={numeric.map((property) => ({
                                        value: String(property.id),
                                        label: property.name,
                                    }))}
                                    onChange={(value) => updateSeries(index, { property_id: Number(value) })}
                                />
                            )}
                            {series.aggregation === 'count' && (
                                <details open={(series.filters?.length ?? 0) > 0 || undefined}>
                                    <summary className="cursor-pointer text-sm text-muted-foreground">
                                        {(series.filters?.length ?? 0) > 0
                                            ? `Filter (${series.filters?.length})`
                                            : 'Keine Filter'}
                                    </summary>
                                    <div className="pt-3">
                                        <ChartFilterEditor
                                            heading="Nur zählen, wenn"
                                            properties={properties}
                                            filters={series.filters ?? []}
                                            onChange={(filters) => updateSeries(index, { filters })}
                                        />
                                    </div>
                                </details>
                            )}
                            {!['pie', 'gauge'].includes(settings.chart_type) && settings.series.length > 1 && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        onChange({ ...settings, series: settings.series.filter((_, i) => i !== index) })
                                    }
                                >
                                    Reihe entfernen
                                </Button>
                            )}
                        </div>
                    ))}
                    {!['pie', 'gauge'].includes(settings.chart_type) && settings.series.length < 5 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="self-start"
                            onClick={() =>
                                onChange({
                                    ...settings,
                                    series: [
                                        ...settings.series,
                                        { property_id: null, aggregation: 'count', label: 'Anzahl' },
                                    ],
                                })
                            }
                        >
                            <Plus aria-hidden="true" /> Datenreihe hinzufügen
                        </Button>
                    )}
                </section>
            )}
            {settings.chart_type === 'gauge' && (
                <label htmlFor={`${fieldId}-gauge-max`} className="block text-xs">
                    Maximalwert
                    <Input
                        id={`${fieldId}-gauge-max`}
                        type="number"
                        min="0.000001"
                        max={1000000000}
                        value={settings.gauge_max ?? 100}
                        onChange={(event) => onChange({ ...settings, gauge_max: Number(event.target.value) })}
                    />
                    <span className="text-muted-foreground">Die Skala beginnt bei 0.</span>
                </label>
            )}
            {settings.chart_type === 'bar' && (
                <ChartChoice
                    label="Ausrichtung"
                    value={settings.orientation}
                    options={[
                        { value: 'vertical', label: 'Senkrecht' },
                        { value: 'horizontal', label: 'Waagrecht' },
                    ]}
                    onChange={(value) => onChange({ ...settings, orientation: value as ChartSettings['orientation'] })}
                />
            )}
            {settings.chart_type !== 'gauge' && (
                <details className="space-y-3 rounded-md border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Weitere Optionen</summary>
                    <ChartChoice
                        label="Sortieren nach"
                        value={settings.sort.by}
                        options={[
                            { value: 'category', label: 'Kategorie' },
                            { value: 'value', label: 'Wert der ersten Reihe' },
                        ]}
                        onChange={(value) =>
                            onChange({ ...settings, sort: { ...settings.sort, by: value as 'category' | 'value' } })
                        }
                    />
                    <ChartChoice
                        label="Sortierrichtung"
                        value={settings.sort.direction}
                        options={[
                            { value: 'asc', label: 'Aufsteigend' },
                            { value: 'desc', label: 'Absteigend' },
                        ]}
                        onChange={(value) =>
                            onChange({ ...settings, sort: { ...settings.sort, direction: value as 'asc' | 'desc' } })
                        }
                    />
                    <label htmlFor={`${fieldId}-limit`} className="block text-xs">
                        Maximale Kategorien
                        <Input
                            id={`${fieldId}-limit`}
                            type="number"
                            min={1}
                            max={100}
                            value={settings.limit ?? ''}
                            placeholder="Unbegrenzt"
                            onChange={(event) =>
                                onChange({ ...settings, limit: event.target.value ? Number(event.target.value) : null })
                            }
                        />
                    </label>
                    <label htmlFor={`${fieldId}-legend`} className="flex items-center gap-2 text-sm">
                        <Checkbox
                            id={`${fieldId}-legend`}
                            checked={settings.show_legend}
                            onCheckedChange={(checked) => onChange({ ...settings, show_legend: checked })}
                            aria-label="Legende anzeigen"
                        />
                        Legende anzeigen
                    </label>
                    {settings.chart_type !== 'pie' && (
                        <label htmlFor={`${fieldId}-grid`} className="flex items-center gap-2 text-sm">
                            <Checkbox
                                id={`${fieldId}-grid`}
                                checked={settings.show_grid}
                                onCheckedChange={(checked) => onChange({ ...settings, show_grid: checked })}
                                aria-label="Raster anzeigen"
                            />
                            Raster anzeigen
                        </label>
                    )}
                </details>
            )}
        </div>
    );
}
