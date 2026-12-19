import { Plus, Trash2 } from 'lucide-react';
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
                      ranges: [{ id: crypto.randomUUID(), label: 'Bereich 1', min: 0, max: null }],
                  }
                : {}),
            ...(mode === 'custom' && pie.slices.length === 0
                ? { slices: [{ id: crypto.randomUUID(), label: 'Tortenstück 1', filters: [] }] }
                : {}),
        });
    }
    return (
        <section className="flex flex-col gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">Wie entstehen die Tortenstücke?</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                    [
                        { value: 'property', label: 'Nach Eigenschaft' },
                        { value: 'ranges', label: 'Wertebereiche' },
                        { value: 'custom', label: 'Selbst definiert' },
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
                            label="Zahlen-Eigenschaft"
                            value={String(pie.range_property_id ?? '')}
                            options={numeric.map((property) => ({ value: String(property.id), label: property.name }))}
                            onChange={(value) => update({ range_property_id: Number(value) })}
                        />
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Diese Sammlung hat keine Zahlen- oder Formel-Eigenschaft.
                        </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                        „Ab“ ist inklusive, „unter“ exklusiv. Ein leeres Feld bedeutet keine Grenze.
                    </p>
                    {pie.ranges.map((range, index) => (
                        <div
                            key={range.id}
                            className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                        >
                            <Input
                                aria-label={`Name von Wertebereich ${index + 1}`}
                                placeholder="Name"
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
                                aria-label={`Ab Wertebereich ${index + 1}`}
                                placeholder="Ab"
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
                                aria-label={`Unter Wertebereich ${index + 1}`}
                                placeholder="Unter"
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
                                aria-label={`Wertebereich ${index + 1} entfernen`}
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
                                            label: `Bereich ${pie.ranges.length + 1}`,
                                            min: 0,
                                            max: null,
                                        },
                                    ],
                                })
                            }
                        >
                            <Plus /> Wertebereich hinzufügen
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
                                    aria-label={`Name von Tortenstück ${index + 1}`}
                                    placeholder="Name des Tortenstücks"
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
                                    aria-label={`Tortenstück ${index + 1} entfernen`}
                                    onClick={() => update({ slices: pie.slices.filter((_, i) => i !== index) })}
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                            <ChartFilterEditor
                                heading="Einträge zählen, wenn"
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
                                            label: `Tortenstück ${pie.slices.length + 1}`,
                                            filters: [],
                                        },
                                    ],
                                })
                            }
                        >
                            <Plus /> Tortenstück hinzufügen
                        </Button>
                    )}
                </div>
            )}
            {pie.mode !== 'property' && (
                <p className="text-xs text-muted-foreground">
                    Bei überschneidenden Bedingungen kann ein Eintrag in mehreren Tortenstücken gezählt werden.
                </p>
            )}
        </section>
    );
}
