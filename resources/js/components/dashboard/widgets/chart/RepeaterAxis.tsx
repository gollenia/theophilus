import { useTranslation } from 'react-i18next';
import type { CollectionProperty } from '@/components/views/table/types';
import { ChartChoice } from './ChartChoice';
import type { ChartSettings } from './chartData';

export function RepeaterAxis({
    property,
    settings,
    onChange,
}: {
    property: CollectionProperty;
    settings: ChartSettings;
    onChange: (settings: ChartSettings) => void;
}) {
    const { t } = useTranslation('dashboard');
    return (
        <ChartChoice
            label={t('xAxis')}
            value={settings.category.repeater_field ?? '#'}
            options={[
                { value: '#', label: t('rowNumber') },
                ...(property.configuration?.fields ?? []).map((field) => ({ value: field.key, label: field.label })),
            ]}
            onChange={(value) =>
                onChange({
                    ...settings,
                    category: { ...settings.category, repeater_field: value === '#' ? null : value },
                })
            }
        />
    );
}
