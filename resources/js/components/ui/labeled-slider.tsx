import { cn } from 'cn';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { Slider } from '@/components/ui/slider';
import { sliderTicks } from '@/components/ui/slider-scale';

type ScaleLabel = { value: number; label: ReactNode };

type LabeledSliderProps = ComponentProps<typeof Slider> & {
    label?: ReactNode;
    labels?: ScaleLabel[];
    ticks?: boolean | number[];
};

export function LabeledSlider({
    label,
    labels = [],
    ticks = false,
    min = 0,
    max = 100,
    step = 1,
    className,
    ...props
}: LabeledSliderProps) {
    const labelId = useId();
    const tickValues = sliderTicks(min, max, step, ticks);
    const scaleLabels = Array.from(
        new Map(
            labels
                .filter(({ value }) => Number.isFinite(value) && value >= min && value <= max)
                .map((item) => [item.value, item]),
        ).values(),
    );
    const position = (value: number) => `${((value - min) / (max - min)) * 100}%`;

    return (
        <div className={cn('grid w-full gap-3', className)}>
            {label && (
                <span id={labelId} className="text-sm font-medium">
                    {label}
                </span>
            )}
            <Slider min={min} max={max} step={step} aria-labelledby={label ? labelId : undefined} {...props} />
            {(tickValues.length > 0 || (max > min && scaleLabels.length > 0)) && (
                <div aria-hidden="true" className="relative mx-2 h-6 text-xs font-medium text-muted-foreground">
                    {tickValues.map((value) => (
                        <span
                            key={value}
                            className="absolute top-0 h-1 w-px bg-muted-foreground/70"
                            style={{ insetInlineStart: position(value) }}
                        />
                    ))}
                    {max > min &&
                        scaleLabels.map(({ value, label: text }) => (
                            <span
                                key={value}
                                className={cn(
                                    'absolute top-2 whitespace-nowrap',
                                    value === min ? '' : value === max ? '-translate-x-full' : '-translate-x-1/2',
                                )}
                                style={{ insetInlineStart: position(value) }}
                            >
                                {text}
                            </span>
                        ))}
                </div>
            )}
        </div>
    );
}
