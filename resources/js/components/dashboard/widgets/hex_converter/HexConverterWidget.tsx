import i18n from 'i18next';
import { Binary } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import type { WidgetHeaderOptions } from '../../WorkspaceWidgetHeader';
import { convertInteger } from './hexConverter';

export const hexConverterWidgetHeader: WidgetHeaderOptions = {
    get defaultTitle() {
        return i18n.t('dashboard:hexConverter');
    },
    icon: Binary,
};

export function HexConverterWidget() {
    const { t: tDash } = useTranslation('dashboard');

    const id = useId();
    const [input, setInput] = useState({ value: '', from: 'hex' as 'hex' | 'decimal' });
    const converted = convertInteger(input.value, input.from);
    const invalid = input.value.trim() !== '' && converted === null;
    const hex = input.from === 'hex' ? input.value : (converted ?? '');
    const decimal = input.from === 'decimal' ? input.value : (converted ?? '');

    return (
        <div className="flex flex-col gap-3">
            <label htmlFor={`${id}-hex`} className="flex flex-col gap-1.5 text-sm font-medium">
                {tDash('hex')}
                <Input
                    id={`${id}-hex`}
                    value={hex}
                    maxLength={1024}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder={tDash('hexHintValue')}
                    aria-invalid={invalid && input.from === 'hex'}
                    aria-describedby={invalid && input.from === 'hex' ? `${id}-error` : undefined}
                    onChange={(event) => setInput({ value: event.target.value, from: 'hex' })}
                />
            </label>
            <label htmlFor={`${id}-decimal`} className="flex flex-col gap-1.5 text-sm font-medium">
                {tDash('decimal')}
                <Input
                    id={`${id}-decimal`}
                    value={decimal}
                    maxLength={1024}
                    inputMode="text"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder={tDash('decimalHintValue')}
                    aria-invalid={invalid && input.from === 'decimal'}
                    aria-describedby={invalid && input.from === 'decimal' ? `${id}-error` : undefined}
                    onChange={(event) => setInput({ value: event.target.value, from: 'decimal' })}
                />
            </label>
            {invalid && (
                <p id={`${id}-error`} role="status" className="text-sm text-destructive">
                    {input.from === 'hex' ? tDash('invalidHex') : tDash('invalidDecimal')}
                </p>
            )}
        </div>
    );
}
