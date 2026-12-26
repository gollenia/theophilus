import { CalendarDays, ListChecks, Settings2, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { CalendarPropertySwitch } from './CalendarPropertySwitch';
import { DecimalPlacesSelect } from './DecimalPlacesSelect';
import { UnitInput } from './UnitInput';

export function PropertyDetails({ title, children }: { title: string; children: ReactNode }) {
    return (
        <InspectorSection title={title} icon={<Settings2 />}>
            <div className="grid grid-cols-1 gap-2">{children}</div>
        </InspectorSection>
    );
}

export function MultipleSelection({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
    const { t } = useTranslation('collections');
    return (
        <Label className="flex items-center justify-between gap-2">
            {t('allowMultiple')}
            <Switch checked={checked} onCheckedChange={onChange} />
        </Label>
    );
}

export function PropertyOptions({ children }: { children: ReactNode }) {
    const { t } = useTranslation('collections');
    return (
        <InspectorSection title={t('propertyOptions')} icon={<ListChecks />}>
            <div className="grid grid-cols-1 gap-3">{children}</div>
        </InspectorSection>
    );
}

export function PropertyCalendar({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
    const { t } = useTranslation('collections');
    return (
        <InspectorSection title={t('calendar')} icon={<CalendarDays />}>
            <CalendarPropertySwitch checked={checked} onChange={onChange} />
        </InspectorSection>
    );
}

export function PropertyFormat({
    unit,
    onUnit,
    decimals,
    onDecimals,
    compact = false,
}: {
    unit: string;
    onUnit: (value: string) => void;
    decimals?: number;
    onDecimals?: (value: number) => void;
    compact?: boolean;
}) {
    const { t } = useTranslation('collections');
    return (
        <InspectorSection title={t('propertyFormat')} icon={<SlidersHorizontal />}>
            <div className="grid grid-cols-1 gap-3">
                <UnitInput compact={compact} value={unit} onChange={onUnit} />
                {onDecimals && decimals !== undefined && (
                    <DecimalPlacesSelect compact={compact} value={decimals} onChange={onDecimals} />
                )}
            </div>
        </InspectorSection>
    );
}
