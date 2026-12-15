import { type BaseComponentProps, useBoundProp, useStateStore } from '@json-render/react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type StringInputProps = { label: string; value: string };
function StringInput({ props, bindings, type }: BaseComponentProps<StringInputProps> & { type: 'text' | 'date' }) {
    const id = useId();
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{props.label}</Label>
            <Input
                id={id}
                type={type}
                maxLength={type === 'text' ? 200 : undefined}
                value={value ?? ''}
                onChange={(event) => setValue(event.target.value)}
            />
        </div>
    );
}
export function InteractiveTextInput(props: BaseComponentProps<StringInputProps>) {
    return <StringInput {...props} type="text" />;
}
export function InteractiveDateInput(props: BaseComponentProps<StringInputProps>) {
    return <StringInput {...props} type="date" />;
}
export function InteractiveCheckbox({ props, bindings }: BaseComponentProps<{ label: string; checked: boolean }>) {
    const id = useId();
    const [checked, setChecked] = useBoundProp(props.checked, bindings?.checked);
    return (
        <div className="flex items-center gap-3">
            <Checkbox id={id} checked={checked ?? false} onCheckedChange={setChecked} />
            <Label htmlFor={id}>{props.label}</Label>
        </div>
    );
}
export function InteractiveButton({
    props,
}: BaseComponentProps<{ label: string; target: string; value: string | number | boolean }>) {
    const { set } = useStateStore();
    return (
        <Button type="button" variant="outline" onClick={() => set(props.target, props.value)}>
            {props.label}
        </Button>
    );
}
export function formattedInteractiveValue(value: unknown, decimals?: number, unit?: string): string {
    if (value === null || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return '–';
    const formatted =
        typeof value === 'number' && decimals !== undefined
            ? new Intl.NumberFormat('de-AT', { maximumFractionDigits: decimals }).format(value)
            : String(value);
    return unit ? `${formatted} ${unit}` : formatted;
}
export function InteractiveResult({
    props,
}: BaseComponentProps<{ label: string; value: unknown; unit?: string; decimals?: number }>) {
    return (
        <p className="text-sm">
            {props.label}: <strong>{formattedInteractiveValue(props.value, props.decimals, props.unit)}</strong>
        </p>
    );
}
export function InteractiveDynamicText({
    props,
}: BaseComponentProps<{ label: string; value: unknown; unit?: string; decimals?: number }>) {
    return (
        <p className="text-sm">
            {props.label}
            {formattedInteractiveValue(props.value, props.decimals, props.unit)}
        </p>
    );
}
export function InteractiveProgress({
    props,
}: BaseComponentProps<{ label: string; value: number | null; max: number }>) {
    const id = useId();
    if (typeof props.value !== 'number' || !Number.isFinite(props.value))
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {props.label}: –
            </p>
        );
    const value = Math.min(props.max, Math.max(0, props.value));
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{props.label}</Label>
            <progress id={id} value={value} max={props.max} className="h-2 w-full accent-primary" />
        </div>
    );
}
