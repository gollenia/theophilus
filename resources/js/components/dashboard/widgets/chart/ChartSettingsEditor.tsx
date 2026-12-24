import { ChartArea, ChartColumn, ChartLine, ChartPie, Gauge, Plus } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { numericField } from '@/components/views/table/repeater';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { ChartChoice } from './ChartChoice';
import { ChartFilterEditor } from './ChartFilterEditor';
import { chartColors } from './ChartLegend';
import { type ChartSettings, defaultChartSettings } from './chartData';
import { chartMeasurements, measurementId } from './chartMeasurements';
import { PieChartEditor } from './PieChartEditor';
import { RepeaterAxis } from './RepeaterAxis';
import { repeaterSettings } from './repeaterChart';

export function ChartSettingsEditor({
    entries,
    settings,
    properties,
    onChange,
}: {
    entries: CollectionEntry[];
    settings: ChartSettings;
    properties: CollectionProperty[];
    onChange: (settings: ChartSettings) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const fieldId = useId();
    const category = properties.find((property) => property.id === settings.category.property_id);
    const rows = settings.category.entry_id != null;
    const repeaters = properties.filter(
        (property) => property.type === 'repeater' && property.configuration?.fields?.some(numericField),
    );
    const numeric = chartMeasurements(rows ? repeaters.filter((item) => item.id === category?.id) : properties);
    function collectionSettings() {
        return { ...settings, category: defaultChartSettings.category, series: defaultChartSettings.series };
    }
    function selectSource(value: string) {
        const property = repeaters.find((item) => String(item.id) === value);
        if (!property) return onChange(collectionSettings());
        const entry =
            entries.find((item) => item.id === settings.category.entry_id) ??
            entries.find((item) => item.property_values.some((v) => v.property_id === property.id && v.value_text)) ??
            entries[0];
        if (entry) onChange(repeaterSettings(settings, property, entry.id));
    }
    const updateSeries = (index: number, patch: Partial<ChartSettings['series'][number]>) =>
        onChange({
            ...settings,
            series: settings.series.map((series, i) => (i === index ? { ...series, ...patch } : series)),
        });
    return (
        <div className="flex flex-col gap-6">
            <fieldset className="flex flex-col gap-3">
                <legend className="text-sm font-medium text-muted-foreground">{tDash('chartType')}</legend>
                <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-5 @sm:grid-cols-3">
                    {(
                        [
                            { value: 'bar', label: tDash('bar'), icon: ChartColumn },
                            { value: 'line', label: tDash('line'), icon: ChartLine },
                            { value: 'area', label: tDash('area'), icon: ChartArea },
                            { value: 'pie', label: tDash('pie'), icon: ChartPie },
                            { value: 'gauge', label: tDash('gauge'), icon: Gauge },
                        ] as const
                    ).map(({ value, label, icon: Icon }) => (
                        <Button
                            key={value}
                            type="button"
                            variant="outline"
                            aria-pressed={settings.chart_type === value}
                            className={`h-auto min-h-20 flex-col gap-2 py-3 ${settings.chart_type === value ? 'border-primary bg-accent ring-1 ring-primary' : 'bg-muted/40'}`}
                            onClick={() =>
                                onChange({
                                    ...(rows && (value === 'pie' || value === 'gauge')
                                        ? collectionSettings()
                                        : settings),
                                    chart_type: value,
                                })
                            }
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            <span>{label}</span>
                        </Button>
                    ))}
                </div>
            </fieldset>
            {settings.chart_type !== 'pie' &&
                settings.chart_type !== 'gauge' &&
                (rows || (repeaters.length > 0 && entries.length > 0)) && (
                    <section className="grid min-w-0 gap-3">
                        <ChartChoice
                            label={tDash('pointSource')}
                            value={rows ? String(settings.category.property_id) : 'entries'}
                            options={[
                                { value: 'entries', label: tDash('collectionEntries') },
                                ...repeaters.map((item) => ({
                                    value: String(item.id),
                                    label: tDash('repeaterRows', { name: item.name }),
                                })),
                            ]}
                            onChange={selectSource}
                        />
                        {rows && category && (
                            <>
                                <ChartChoice
                                    label={tDash('sourceEntry')}
                                    value={String(settings.category.entry_id)}
                                    options={entries.map((entry) => ({
                                        value: String(entry.id),
                                        label: entry.title || tDash('unnamed'),
                                    }))}
                                    onChange={(value) =>
                                        onChange({
                                            ...settings,
                                            category: { ...settings.category, entry_id: Number(value) },
                                        })
                                    }
                                />
                                <RepeaterAxis property={category} settings={settings} onChange={onChange} />
                                <p className="text-xs text-muted-foreground">{tDash('rowChartHint')}</p>
                            </>
                        )}
                    </section>
                )}
            {settings.chart_type === 'pie' && (
                <PieChartEditor settings={settings} properties={properties} onChange={onChange} />
            )}
            {!rows &&
                settings.chart_type !== 'gauge' &&
                (settings.chart_type !== 'pie' || !settings.pie || settings.pie.mode === 'property') && (
                    <section className="flex flex-col gap-3">
                        <h3 className="text-sm font-medium text-muted-foreground">
                            {settings.chart_type === 'pie' ? tDash('splitBy') : tDash('groupEntries')}
                        </h3>
                        <div className="grid gap-3 @lg:grid-cols-2">
                            <ChartChoice
                                label={tDash('groupBy')}
                                value={String(settings.category.property_id ?? 'title')}
                                options={[
                                    { value: 'title', label: tDash('pageTitle') },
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
                                    label={tDash('interval')}
                                    value={settings.category.date_interval ?? 'day'}
                                    options={[
                                        { value: 'day', label: tDash('day') },
                                        { value: 'month', label: tDash('month') },
                                        { value: 'year', label: tDash('year') },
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
                        {settings.chart_type === 'pie' ? tDash('sliceValue') : tDash('whatToShow')}
                    </h3>
                    {settings.chart_type === 'pie' && (
                        <p className="text-xs text-muted-foreground">{tDash('positiveHint')}</p>
                    )}
                    {(['pie', 'gauge'].includes(settings.chart_type)
                        ? settings.series.slice(0, 1)
                        : settings.series
                    ).map((series, index) => (
                        <div
                            // biome-ignore lint/suspicious/noArrayIndexKey: Series have no persistent identifier and are edited in place.
                            key={`${index}-${series.property_id}`}
                            className="grid min-w-0 grid-cols-1 gap-3 rounded-lg border p-4"
                        >
                            <div className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: chartColors[index % chartColors.length] }}
                                />
                                <Input
                                    aria-label={tDash('seriesLabel', { n: index + 1 })}
                                    placeholder={
                                        series.aggregation === 'count'
                                            ? tDash('count')
                                            : (numeric.find((item) => item.value === measurementId(series))?.label ??
                                              tDash('series', { n: index + 1 }))
                                    }
                                    value={series.label ?? ''}
                                    maxLength={100}
                                    onChange={(event) => updateSeries(index, { label: event.target.value })}
                                />
                            </div>
                            {!rows && (
                                <ChartChoice
                                    label={tDash('calculationN', { n: index + 1 })}
                                    value={series.aggregation}
                                    options={[
                                        { value: 'count', label: tDash('count') },
                                        ...(numeric.length
                                            ? [
                                                  { value: 'sum', label: tDash('sum') },
                                                  { value: 'avg', label: tDash('average') },
                                                  { value: 'min', label: tDash('minimum') },
                                                  { value: 'max', label: tDash('maximum') },
                                              ]
                                            : []),
                                    ]}
                                    onChange={(value) => {
                                        const source =
                                            value === 'count'
                                                ? undefined
                                                : (numeric.find((item) => item.value === measurementId(series)) ??
                                                  numeric[0]);
                                        updateSeries(index, {
                                            aggregation: value as typeof series.aggregation,
                                            property_id: source?.property.id ?? null,
                                            repeater_field: source?.field?.key,
                                            filters: value === 'count' ? (series.filters ?? []) : [],
                                        });
                                    }}
                                />
                            )}
                            {series.aggregation !== 'count' && (
                                <ChartChoice
                                    label={tDash('valueN', { n: index + 1 })}
                                    value={measurementId(series)}
                                    options={numeric}
                                    onChange={(value) => {
                                        const source = numeric.find((item) => item.value === value);
                                        if (source)
                                            updateSeries(index, {
                                                property_id: source.property.id,
                                                repeater_field: source.field?.key,
                                            });
                                    }}
                                />
                            )}
                            {series.aggregation === 'count' && (
                                <details open={(series.filters?.length ?? 0) > 0 || undefined}>
                                    <summary className="cursor-pointer text-sm text-muted-foreground">
                                        {(series.filters?.length ?? 0) > 0
                                            ? `${tDash('filter')} (${series.filters?.length})`
                                            : tDash('noFilters')}
                                    </summary>
                                    <div className="pt-3">
                                        <ChartFilterEditor
                                            heading={tDash('countIf')}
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
                                    {tDash('removeSeries')}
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
                                        rows
                                            ? {
                                                  property_id: category?.id ?? null,
                                                  repeater_field: (
                                                      numeric.find(
                                                          (item) =>
                                                              !settings.series.some(
                                                                  (series) => measurementId(series) === item.value,
                                                              ),
                                                      ) ?? numeric[0]
                                                  )?.field?.key,
                                                  aggregation: 'sum',
                                                  label: null,
                                              }
                                            : { property_id: null, aggregation: 'count', label: null },
                                    ],
                                })
                            }
                        >
                            <Plus aria-hidden="true" /> {tDash('addSeries')}
                        </Button>
                    )}
                </section>
            )}
            {settings.chart_type === 'gauge' && (
                <label htmlFor={`${fieldId}-gauge-max`} className="block text-xs">
                    {tDash('maxValue')}
                    <Input
                        id={`${fieldId}-gauge-max`}
                        type="number"
                        min="0.000001"
                        max={1000000000}
                        value={settings.gauge_max ?? 100}
                        onChange={(event) => onChange({ ...settings, gauge_max: Number(event.target.value) })}
                    />
                    <span className="text-muted-foreground">{tDash('scale')}</span>
                </label>
            )}
            {settings.chart_type === 'bar' && (
                <ChartChoice
                    label={tDash('orientation')}
                    value={settings.orientation}
                    options={[
                        { value: 'vertical', label: tDash('vertical') },
                        { value: 'horizontal', label: tDash('horizontal') },
                    ]}
                    onChange={(value) => onChange({ ...settings, orientation: value as ChartSettings['orientation'] })}
                />
            )}
            {settings.chart_type !== 'gauge' && (
                <details className="space-y-3 rounded-md border p-3">
                    <summary className="cursor-pointer text-sm font-medium">{tDash('moreOptions')}</summary>
                    <ChartChoice
                        label={tDash('sortBy')}
                        value={settings.sort.by}
                        options={[
                            { value: 'category', label: tDash('category') },
                            { value: 'value', label: tDash('firstSeries') },
                        ]}
                        onChange={(value) =>
                            onChange({ ...settings, sort: { ...settings.sort, by: value as 'category' | 'value' } })
                        }
                    />
                    <ChartChoice
                        label={tDash('sortOrder')}
                        value={settings.sort.direction}
                        options={[
                            { value: 'asc', label: tDash('ascending') },
                            { value: 'desc', label: tDash('descending') },
                        ]}
                        onChange={(value) =>
                            onChange({ ...settings, sort: { ...settings.sort, direction: value as 'asc' | 'desc' } })
                        }
                    />
                    <label htmlFor={`${fieldId}-limit`} className="block text-xs">
                        {tDash('maxCategories')}
                        <Input
                            id={`${fieldId}-limit`}
                            type="number"
                            min={1}
                            max={100}
                            value={settings.limit ?? ''}
                            placeholder={tDash('unlimited')}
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
                            aria-label={tDash('legend')}
                        />
                        {tDash('legend')}
                    </label>
                    {settings.chart_type !== 'pie' && (
                        <label htmlFor={`${fieldId}-grid`} className="flex items-center gap-2 text-sm">
                            <Checkbox
                                id={`${fieldId}-grid`}
                                checked={settings.show_grid}
                                onCheckedChange={(checked) => onChange({ ...settings, show_grid: checked })}
                                aria-label={tDash('grid')}
                            />
                            {tDash('grid')}
                        </label>
                    )}
                </details>
            )}
        </div>
    );
}
