import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui/switch';

export function WriteAccessSwitch({
    checked,
    onCheckedChange,
    disabled,
    recipient,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    recipient?: string;
}) {
    const { t } = useTranslation('workspace');
    const switchId = useId();
    return (
        <label htmlFor={switchId} className="inline-flex shrink-0 items-center gap-2 text-sm">
            {t('share.write')}
            <Switch
                id={switchId}
                checked={checked}
                onCheckedChange={onCheckedChange}
                disabled={disabled}
                aria-label={recipient ? t('share.writeFor', { name: recipient }) : t('share.write')}
            />
        </label>
    );
}
