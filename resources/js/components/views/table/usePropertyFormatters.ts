import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n';
import { formatComputedProperty } from './computedProperty';
import { formatHistoricalDate } from './historicalDate';
import { formatDate, formatFormulaValue, formatNumber } from './propertyFormatting';
import type { CollectionEntry, PropertyType } from './types';

export function usePropertyFormatters() {
    const { t } = useTranslation('collections');
    const { region } = useFormatters();
    return useMemo(() => {
        const labels = { yes: t('yes'), no: t('no'), ce: t('ce'), bce: t('bce') };
        return {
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
