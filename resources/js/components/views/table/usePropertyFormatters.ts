import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n';
import { formatComputedProperty } from './computedProperty';
import { formatHistoricalDate } from './historicalDate';
import { formatDate, formatFormulaValue, formatNumber } from './propertyFormatting';
import type { PreviewValue } from './RepeaterPreviewValue';
import {
    fieldUnit,
    fieldValue,
    previewUnit,
    type RepeaterField,
    type RepeaterRow,
    readRows,
    summarize,
} from './repeater';
import type { CollectionEntry, CollectionProperty, PropertyType } from './types';

export function usePropertyFormatters() {
    const { t } = useTranslation('collections');
    const { region } = useFormatters();
    return useMemo(() => {
        const labels = { yes: t('yes'), no: t('no'), ce: t('ce'), bce: t('bce') };
        function formatField(field: RepeaterField, value: RepeaterRow[string] | undefined, unit?: string | null) {
            if (value == null) return '';
            if (field.type === 'catalog') return field.catalog?.items?.[String(value)]?.name ?? String(value);
            if (field.type === 'date') return formatDate(String(value), region);
            if (field.type === 'formula' && typeof value === 'number')
                return formatNumber(value, field.decimal_places ?? 2, unit || field.unit, region);
            return formatFormulaValue(value, unit, labels, region);
        }
        return {
            formatField,
            repeater: (property: Pick<CollectionProperty, 'configuration'>, text?: string | null): PreviewValue => {
                const rows = readRows(text);
                const fields = property.configuration?.fields ?? [];
                const preview = property.configuration?.preview;
                const count = t('repeater.rows', { count: rows.length });
                if (preview?.mode === 'count') return { value: count };
                if (!rows.length) return { value: '' };
                if (preview && preview.mode !== 'compact') {
                    const field = fields.find((f) => f.key === preview.field);
                    if (field)
                        return {
                            value:
                                formatField(
                                    field,
                                    summarize(rows, field, preview.mode),
                                    preview.unit ?? previewUnit(rows, field, preview.mode),
                                ) || '—',
                            count: preview.show_count === false ? undefined : count,
                        };
                }
                const value = rows
                    .slice(0, 2)
                    .map((row) =>
                        fields
                            .map((field) => formatField(field, fieldValue(field, row), fieldUnit(field, row)))
                            .filter(Boolean)
                            .join(' · '),
                    )
                    .join('  /  ');
                return { value: rows.length > 2 ? `${value}  +${rows.length - 2}` : value };
            },
            unnamed: t('unnamed'),
            boolean: (value: boolean) => (value ? labels.yes : labels.no),
            formatDate: (value?: string | null) => formatDate(value, region),
            formatNumber: (value: number | string | null | undefined, digits: number, unit?: string | null) =>
                formatNumber(value, digits, unit, region),
            formatFormulaValue: (value: string | number | boolean | null | undefined, unit?: string | null) =>
                formatFormulaValue(value, unit, labels, region),
            formatComputedProperty: (entry: CollectionEntry, type: PropertyType) =>
                formatComputedProperty(entry, type, region, (count) => t('reading', { count })),
            formatHistoricalDate: (value?: string | null) =>
                formatHistoricalDate(value, labels, (date) => t('approx', { date })),
        };
    }, [t, region]);
}
