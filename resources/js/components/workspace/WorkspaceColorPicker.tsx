import { useTranslation } from 'react-i18next';
import { ColorPicker } from '@/components/ui/color-picker';

interface WorkspaceColorPickerProps {
    value: string | null;
    onChange: (color: string | null) => void;
    error?: string;
}

export function WorkspaceColorPicker({ value, onChange, error }: WorkspaceColorPickerProps) {
    const { t } = useTranslation(['workspace', 'common']);
    return (
        <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">{t('common:icon.color')}</legend>
            <ColorPicker inline label={t('edit.color')} value={value} onChange={onChange} />
            {error && <p className="text-sm text-destructive">{error}</p>}
        </fieldset>
    );
}
