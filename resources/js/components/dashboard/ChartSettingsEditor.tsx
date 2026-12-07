import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CollectionProperty } from '@/components/views/table/types';
import { ChartFilterEditor } from './ChartFilterEditor';
import type { ChartSettings } from './chartData';

function Choice({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <div className="space-y-1">
            <span className="text-xs font-medium">{label}</span>
            <Select
                items={Object.fromEntries(options.map((option) => [option.value, option.label]))}
                value={value}
                onValueChange={(next) => {
                    if (next !== null) onChange(next);
                }}
            >
                <SelectTrigger className="w-full bg-background" size="sm" aria-label={label}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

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
        <div className="space-y-3">
            {settings.chart_type !== 'gauge' && (
                <Choice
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
                            category: { property_id: value === 'title' ? null : Number(value), date_interval: null },
                        })
                    }
                />
            )}
            {settings.chart_type !== 'gauge' && category?.type === 'date' && (
                <Choice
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
                            category: { ...settings.category, date_interval: value as 'day' | 'month' | 'year' },
                        })
                    }
                />
            )}
            <p className="text-sm font-medium">Datenreihen</p>
            {settings.chart_type === 'pie' && (
                <p className="text-xs text-muted-foreground">
                    Das Kreisdiagramm zeigt die erste Datenreihe und berücksichtigt nur positive Werte.
                </p>
            )}
            {(['pie', 'gauge'].includes(settings.chart_type) ? settings.series.slice(0, 1) : settings.series).map(
                (series, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: Series have no persistent identifier and are edited in place.
                    <div key={`${index}-${series.property_id}`} className="space-y-2 rounded-md border p-2">
                        <Choice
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
                            <Choice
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
                            <ChartFilterEditor
                                heading="Nur zählen, wenn"
                                properties={properties}
                                filters={series.filters ?? []}
                                onChange={(filters) => updateSeries(index, { filters })}
                            />
                        )}
                        <Input
                            aria-label={`Beschriftung Reihe ${index + 1}`}
                            placeholder="Beschriftung"
                            value={series.label ?? ''}
                            maxLength={100}
                            onChange={(event) => updateSeries(index, { label: event.target.value })}
                        />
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
                ),
            )}
            {!['pie', 'gauge'].includes(settings.chart_type) && settings.series.length < 5 && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        onChange({
                            ...settings,
                            series: [...settings.series, { property_id: null, aggregation: 'count', label: 'Anzahl' }],
                        })
                    }
                >
                    Datenreihe hinzufügen
                </Button>
            )}
            <Choice
                label="Diagrammtyp"
                value={settings.chart_type}
                options={[
                    { value: 'bar', label: 'Säulen' },
                    { value: 'line', label: 'Linien' },
                    { value: 'area', label: 'Flächen' },
                    { value: 'pie', label: 'Kreis' },
                    { value: 'gauge', label: 'Gauge' },
                ]}
                onChange={(value) => onChange({ ...settings, chart_type: value as ChartSettings['chart_type'] })}
            />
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
                <Choice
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
                    <Choice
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
                    <Choice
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
