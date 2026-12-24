import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CollectionProperty } from '@/components/views/table/types';
import { ChartChoice } from './ChartChoice';
import { ChartFilterEditor } from './ChartFilterEditor';
import type { ChartSettings } from './chartData';

export const defaultPieSettings: NonNullable<ChartSettings['pie']> = {
    mode: 'property',
    range_property_id: null,
    ranges: [],
    slices: [],
};

export function PieChartEditor({
    settings,
    properties,
    onChange,
}: {
    settings: ChartSettings;
    properties: CollectionProperty[];
    onChange: (settings: ChartSettings) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const pie = settings.pie ?? defaultPieSettings;
    const numeric = properties.filter((property) => property.type === 'number' || property.type === 'formula');
    function update(patch: Partial<NonNullable<ChartSettings['pie']>>) {
        onChange({ ...settings, pie: { ...pie, ...patch } });
    }
    function selectMode(mode: NonNullable<ChartSettings['pie']>['mode']) {
        update({
            mode,
            ...(mode === 'ranges' && pie.ranges.length === 0
                ? {
                      range_property_id: numeric[0]?.id ?? null,
                      ranges: [{ id: crypto.randomUUID(), label: tDash('firstRange'), min: 0, max: null }],
                  }
                : {}),
            ...(mode === 'custom' && pie.slices.length === 0
                ? { slices: [{ id: crypto.randomUUID(), label: tDash('firstSlice'), filters: [] }] }
                : {}),
        });
    }
    return (
        <section className="flex flex-col gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">{tDash('makeSlices')}</h3>
            <div className="grid grid-cols-1 gap-2 @lg:grid-cols-3">
                {(
                    [
                        { value: 'property', label: tDash('byProperty') },
                        { value: 'ranges', label: tDash('ranges') },
                        { value: 'custom', label: tDash('custom') },
                    ] as const
                ).map(({ value, label }) => (
                    <Button
                        key={value}
                        type="button"
                        variant="outline"
                        aria-pressed={pie.mode === value}
                        className={pie.mode === value ? 'border-primary bg-accent ring-1 ring-primary' : undefined}
                        onClick={() => selectMode(value)}
                    >
                        {label}
                    </Button>
                ))}
            </div>
            {pie.mode === 'ranges' && (
                <div className="flex flex-col gap-3">
                    {numeric.length ? (
                        <ChartChoice
                            label={tDash('numberProperty')}
                            value={String(pie.range_property_id ?? '')}
                            options={numeric.map((property) => ({ value: String(property.id), label: property.name }))}
                            onChange={(value) => update({ range_property_id: Number(value) })}
                        />
                    ) : (
                        <p className="text-sm text-muted-foreground">{tDash('noNumber')}</p>
                    )}
                    <p className="text-xs text-muted-foreground">{tDash('bounds')}</p>
                    {pie.ranges.map((range, index) => (
                        <div
                            key={range.id}
                            className="grid gap-2 rounded-lg border p-3 @lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                        >
                            <Input
                                aria-label={tDash('rangeName', { n: index + 1 })}
                                placeholder={tDash('name')}
                                maxLength={100}
                                value={range.label}
                                onChange={(event) =>
                                    update({
                                        ranges: pie.ranges.map((item, i) =>
                                            i === index ? { ...item, label: event.target.value } : item,
                                        ),
                                    })
                                }
                            />
                            <Input
                                aria-label={tDash('rangeFrom', { n: index + 1 })}
                                placeholder={tDash('from')}
                                type="number"
                                step="any"
                                value={range.min ?? ''}
                                onChange={(event) =>
                                    update({
                                        ranges: pie.ranges.map((item, i) =>
                                            i === index
                                                ? {
                                                      ...item,
                                                      min:
                                                          event.target.value === '' ? null : Number(event.target.value),
                                                  }
                                                : item,
                                        ),
                                    })
                                }
                            />
                            <Input
                                aria-label={tDash('rangeBelow', { n: index + 1 })}
                                placeholder={tDash('below')}
                                type="number"
                                step="any"
                                value={range.max ?? ''}
                                onChange={(event) =>
                                    update({
                                        ranges: pie.ranges.map((item, i) =>
                                            i === index
                                                ? {
                                                      ...item,
                                                      max:
                                                          event.target.value === '' ? null : Number(event.target.value),
                                                  }
                                                : item,
                                        ),
                                    })
                                }
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={tDash('removeRange', { n: index + 1 })}
                                onClick={() => update({ ranges: pie.ranges.filter((_, i) => i !== index) })}
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    ))}
                    {pie.ranges.length < 20 && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="self-start"
                            onClick={() =>
                                update({
                                    ranges: [
                                        ...pie.ranges,
                                        {
                                            id: crypto.randomUUID(),
                                            label: tDash('range', { n: pie.ranges.length + 1 }),
                                            min: 0,
                                            max: null,
                                        },
                                    ],
                                })
                            }
                        >
                            <Plus /> {tDash('addRange')}
                        </Button>
                    )}
                </div>
            )}
            {pie.mode === 'custom' && (
                <div className="flex flex-col gap-3">
                    {pie.slices.map((slice, index) => (
                        <div key={slice.id} className="flex flex-col gap-3 rounded-lg border p-3">
                            <div className="flex items-center gap-2">
                                <Input
                                    aria-label={tDash('sliceLabel', { n: index + 1 })}
                                    placeholder={tDash('sliceName')}
                                    maxLength={100}
                                    value={slice.label}
                                    onChange={(event) =>
                                        update({
                                            slices: pie.slices.map((item, i) =>
                                                i === index ? { ...item, label: event.target.value } : item,
                                            ),
                                        })
                                    }
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={tDash('removeSlice', { n: index + 1 })}
                                    onClick={() => update({ slices: pie.slices.filter((_, i) => i !== index) })}
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                            <ChartFilterEditor
                                heading={tDash('countWhen')}
                                properties={properties}
                                filters={slice.filters}
                                onChange={(filters) =>
                                    update({
                                        slices: pie.slices.map((item, i) =>
                                            i === index ? { ...item, filters } : item,
                                        ),
                                    })
                                }
                            />
                        </div>
                    ))}
                    {pie.slices.length < 20 && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="self-start"
                            onClick={() =>
                                update({
                                    slices: [
                                        ...pie.slices,
                                        {
                                            id: crypto.randomUUID(),
                                            label: tDash('sliceN', { n: pie.slices.length + 1 }),
                                            filters: [],
                                        },
                                    ],
                                })
                            }
                        >
                            <Plus /> {tDash('addSlice')}
                        </Button>
                    )}
                </div>
            )}
            {pie.mode !== 'property' && <p className="text-xs text-muted-foreground">{tDash('overlapHint')}</p>}
        </section>
    );
}
