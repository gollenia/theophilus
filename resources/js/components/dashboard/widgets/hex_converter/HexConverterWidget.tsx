import { Binary } from 'lucide-react';
import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import type { WidgetHeaderOptions } from '../../WorkspaceWidgetHeader';
import { convertInteger } from './hexConverter';

export const hexConverterWidgetHeader: WidgetHeaderOptions = {
    defaultTitle: 'Hex-Dezimal-Umrechner',
    icon: Binary,
};

export function HexConverterWidget() {
    const id = useId();
    const [input, setInput] = useState({ value: '', from: 'hex' as 'hex' | 'decimal' });
    const converted = convertInteger(input.value, input.from);
    const invalid = input.value.trim() !== '' && converted === null;
    const hex = input.from === 'hex' ? input.value : (converted ?? '');
    const decimal = input.from === 'decimal' ? input.value : (converted ?? '');

    return (
        <div className="flex flex-col gap-3">
            <label htmlFor={`${id}-hex`} className="flex flex-col gap-1.5 text-sm font-medium">
                Hexadezimal
                <Input
                    id={`${id}-hex`}
                    value={hex}
                    maxLength={1024}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="z. B. FF"
                    aria-invalid={invalid && input.from === 'hex'}
                    aria-describedby={invalid && input.from === 'hex' ? `${id}-error` : undefined}
                    onChange={(event) => setInput({ value: event.target.value, from: 'hex' })}
                />
            </label>
            <label htmlFor={`${id}-decimal`} className="flex flex-col gap-1.5 text-sm font-medium">
                Dezimal
                <Input
                    id={`${id}-decimal`}
                    value={decimal}
                    maxLength={1024}
                    inputMode="text"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="z. B. 255"
                    aria-invalid={invalid && input.from === 'decimal'}
                    aria-describedby={invalid && input.from === 'decimal' ? `${id}-error` : undefined}
                    onChange={(event) => setInput({ value: event.target.value, from: 'decimal' })}
                />
            </label>
            {invalid && (
                <p id={`${id}-error`} role="status" className="text-sm text-destructive">
                    {input.from === 'hex'
                        ? 'Bitte eine gültige Hexadezimalzahl eingeben.'
                        : 'Bitte eine gültige Dezimalzahl eingeben.'}
                </p>
            )}
        </div>
    );
}
