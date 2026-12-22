import { type BaseComponentProps, useBoundProp } from '@json-render/react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import { DashboardChart } from '@/components/dashboard/widgets/chart/DashboardChart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LabeledSlider } from '@/components/ui/labeled-slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

type Option = { value: string; label: string };
type NumericInput = { label: string; min: number; max: number; step: number; value: number };

export function InteractiveSlider({ props, bindings }: BaseComponentProps<NumericInput>) {
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    return (
        <LabeledSlider
            label={props.label}
            min={props.min}
            max={props.max}
            step={props.step}
            value={value ?? props.min}
            labels={[
                { value: props.min, label: props.min },
                { value: props.max, label: props.max },
            ]}
            ticks
            onValueChange={(next) => setValue(typeof next === 'number' ? next : next[0])}
        />
    );
}

export function InteractiveNumberInput({ props, bindings }: BaseComponentProps<NumericInput>) {
    const id = useId();
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{props.label}</Label>
            <Input
                id={id}
                type="number"
                min={props.min}
                max={props.max}
                step={props.step}
                value={value ?? props.min}
                onChange={(event) => {
                    const next = event.target.valueAsNumber;
                    if (Number.isFinite(next)) setValue(Math.max(props.min, Math.min(props.max, next)));
                }}
            />
        </div>
    );
}

export function InteractiveSwitch({ props, bindings }: BaseComponentProps<{ label: string; checked: boolean }>) {
    const id = useId();
    const [checked, setChecked] = useBoundProp(props.checked, bindings?.checked);
    return (
        <div className="flex items-center gap-3">
            <Switch id={id} checked={checked ?? false} onCheckedChange={setChecked} />
            <Label htmlFor={id}>{props.label}</Label>
        </div>
    );
}

export function InteractiveSelect({
    props,
    bindings,
}: BaseComponentProps<{ label: string; value: string; options: Option[] }>) {
    const { t: tEditor } = useTranslation('editor');

    const id = useId();
    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    const items = Object.fromEntries(props.options.map((option) => [option.value, option.label]));
    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{props.label}</Label>
            <Select
                value={value ?? ''}
                items={items}
                onValueChange={(next) => {
                    if (next !== null) setValue(next);
                }}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue placeholder={tEditor('select')} />
                </SelectTrigger>
                <SelectContent>
                    {props.options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export function InteractiveQuiz({
    props,
    bindings,
}: BaseComponentProps<{ question: string; value: string; options: Option[]; correct: string }>) {
    const { t: tEditor } = useTranslation('editor');

    const [value, setValue] = useBoundProp(props.value, bindings?.value);
    return (
        <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{props.question}</legend>
            <div className="flex flex-wrap gap-2">
                {props.options.map((option) => (
                    <Button
                        key={option.value}
                        type="button"
                        variant={value === option.value ? 'default' : 'outline'}
                        aria-pressed={value === option.value}
                        onClick={() => setValue(option.value)}
                    >
                        {option.label}
                    </Button>
                ))}
            </div>
            {value && (
                <div className="flex items-center gap-3">
                    <p role="status" className="text-sm">
                        {value === props.correct ? tEditor('correct') : tEditor('notQuiteTryAgain')}
                    </p>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setValue('')}>
                        {tEditor('reset')}
                    </Button>
                </div>
            )}
        </fieldset>
    );
}

export function InteractiveChart({
    props,
}: BaseComponentProps<{
    label: string;
    chartType: 'bar' | 'line' | 'pie';
    points: { label: string; value: number | null }[];
}>) {
    const { t: tEditor } = useTranslation('editor');

    if (props.points.some((point) => typeof point.value !== 'number' || !Number.isFinite(point.value)))
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {tEditor('couldNotCalculateTheChartValues')}
            </p>
        );
    const data = props.points.map((point) => ({ name: point.label, series0: point.value as number }));
    const settings = { ...defaultChartSettings, chart_type: props.chartType, show_legend: false };
    return (
        <figure className="space-y-2">
            <figcaption className="text-sm font-medium">{props.label}</figcaption>
            <div className="flex h-64 min-w-0 flex-col">
                <DashboardChart data={data} settings={settings} />
            </div>
        </figure>
    );
}
