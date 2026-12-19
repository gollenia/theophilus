import type { CollectionEntry, CollectionProperty } from '../../../views/table/types';
import type { ChartSettings } from './chartData';
import { type ChartFilter, matchesChartFilters } from './chartFilters.ts';

export function validChartFilters(filters: ChartFilter[], properties: CollectionProperty[]): boolean {
    return (
        filters.length <= 20 &&
        filters.every((filter) => {
            const property = properties.find((item) => String(item.id) === filter.field);
            return (
                Boolean(property && filter.operator && filter.value.trim()) &&
                (!property ||
                    !['number', 'formula'].includes(property.type) ||
                    Number.isFinite(Number(filter.value))) &&
                (property?.type !== 'date' || /^\d{4}-\d{2}-\d{2}$/.test(filter.value)) &&
                (property?.type !== 'boolean' || ['true', 'false'].includes(filter.value)) &&
                (!property ||
                    !['select', 'status'].includes(property.type) ||
                    Boolean(property.options?.some((option) => String(option.id) === filter.value)))
            );
        })
    );
}

function validRange(range: NonNullable<ChartSettings['pie']>['ranges'][number]): boolean {
    return (
        Boolean(range.label.trim()) &&
        (range.min !== null || range.max !== null) &&
        (range.min === null || Number.isFinite(range.min)) &&
        (range.max === null || Number.isFinite(range.max)) &&
        (range.min === null || range.max === null || range.min < range.max)
    );
}

export function pieSettingsForSave(
    pie: NonNullable<ChartSettings['pie']>,
    properties: CollectionProperty[],
    active: boolean,
): NonNullable<ChartSettings['pie']> {
    const rangeProperty = properties.find((property) => property.id === pie.range_property_id);
    const result = {
        ...pie,
        range_property_id:
            rangeProperty && ['number', 'formula'].includes(rangeProperty.type) ? pie.range_property_id : null,
        ranges: active && pie.mode === 'ranges' ? pie.ranges : pie.ranges.filter(validRange),
        slices:
            active && pie.mode === 'custom'
                ? pie.slices
                : pie.slices.filter(
                      (slice) =>
                          Boolean(slice.label.trim()) &&
                          slice.filters.length > 0 &&
                          validChartFilters(slice.filters, properties),
                  ),
    };
    return !active && pieSettingsError(result, properties) ? { ...result, mode: 'property' } : result;
}

export function pieSettingsError(
    pie: NonNullable<ChartSettings['pie']>,
    properties: CollectionProperty[],
): string | null {
    const property = properties.find((item) => item.id === pie.range_property_id);
    if (pie.range_property_id !== null && (!property || !['number', 'formula'].includes(property.type))) {
        return 'Wähle eine gültige Zahlen-Eigenschaft für die Wertebereiche.';
    }
    if (pie.mode === 'ranges' && (!property || pie.ranges.length === 0)) {
        return 'Wähle eine Zahlen-Eigenschaft und mindestens einen Wertebereich.';
    }
    if (pie.mode === 'custom' && pie.slices.length === 0) return 'Erstelle mindestens ein Tortenstück.';
    if (pie.ranges.some((range) => !validRange(range))) return 'Bitte Namen und Grenzen aller Wertebereiche ausfüllen.';
    if (pie.slices.some((slice) => !slice.label.trim() || slice.filters.length === 0)) {
        return 'Jedes Tortenstück benötigt einen Namen und mindestens eine Bedingung.';
    }
    const labels = (pie.mode === 'ranges' ? pie.ranges : pie.mode === 'custom' ? pie.slices : []).map((item) =>
        item.label.trim(),
    );
    if (new Set(labels).size !== labels.length) return 'Tortenstücke benötigen unterschiedliche Namen.';
    return null;
}

export function chartPieData(
    entries: CollectionEntry[],
    properties: CollectionProperty[],
    pie: NonNullable<ChartSettings['pie']>,
    filters: ChartFilter[],
): Record<string, string | number>[] {
    const filtered = entries.filter((entry) => matchesChartFilters(entry, properties, filters));
    if (pie.mode === 'custom') {
        return pie.slices.map((slice) => ({
            name: slice.label,
            series0: filtered.filter((entry) => matchesChartFilters(entry, properties, slice.filters)).length,
        }));
    }
    const property = properties.find((item) => item.id === pie.range_property_id);
    if (!property || !['number', 'formula'].includes(property.type)) return [];
    return pie.ranges.map((range) => ({
        name: range.label,
        series0: filtered.filter((entry) => {
            const formula = entry.formula_results?.[property.id];
            const value =
                property.type === 'formula'
                    ? formula?.error
                        ? null
                        : formula?.value
                    : entry.property_values.find((item) => item.property_id === property.id)?.value_number;
            if (
                value === null ||
                value === undefined ||
                (typeof value === 'string' && !value.trim()) ||
                typeof value === 'boolean' ||
                !Number.isFinite(Number(value))
            )
                return false;
            const numeric = Number(value);
            return (range.min === null || numeric >= range.min) && (range.max === null || numeric < range.max);
        }).length,
    }));
}
