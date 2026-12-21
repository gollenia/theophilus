import { Slider as SliderPrimitive } from '@base-ui/react/slider';
import { cn } from 'cn';

export function Slider({
    className,
    id,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    'aria-valuetext': valueText,
    ...props
}: SliderPrimitive.Root.Props & { id?: string }) {
    return (
        <SliderPrimitive.Root data-slot="slider" className={cn('w-full', className)} thumbAlignment="edge" {...props}>
            <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50">
                <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
                    <SliderPrimitive.Indicator className="h-full bg-primary" />
                </SliderPrimitive.Track>
                <SliderPrimitive.Thumb
                    id={id}
                    aria-label={label}
                    aria-labelledby={labelledBy}
                    aria-valuetext={valueText}
                    className="block size-4 rounded-full border border-primary bg-background shadow-sm ring-ring/50 hover:ring-4 focus-visible:ring-4 focus-visible:outline-hidden"
                />
            </SliderPrimitive.Control>
        </SliderPrimitive.Root>
    );
}
