import { useRef } from 'react';

export function PanelResizeHandle({
    label,
    edge,
    min,
    max,
    size,
    onResize,
    className,
}: {
    label: string;
    edge: 'right' | 'top';
    min: number;
    max: number;
    size: number;
    onResize: (next: number) => void;
    className: string;
}) {
    const horizontal = edge === 'top';
    const increase = horizontal ? 'ArrowUp' : 'ArrowRight';
    const decrease = horizontal ? 'ArrowDown' : 'ArrowLeft';
    const resize = (next: number) => onResize(Math.max(min, Math.min(max, Math.round(next))));
    const drag = useRef<{ pointerId: number; start: number; initial: number } | null>(null);

    return (
        <hr
            aria-label={label}
            aria-orientation={horizontal ? 'horizontal' : 'vertical'}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={size}
            tabIndex={0}
            className={className}
            onPointerDown={(event) => {
                if (event.button !== 0) return;
                drag.current = {
                    pointerId: event.pointerId,
                    start: horizontal ? -event.clientY : event.clientX,
                    initial: size,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
                event.preventDefault();
            }}
            onPointerMove={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                resize(drag.current.initial + (horizontal ? -event.clientY : event.clientX) - drag.current.start);
            }}
            onPointerUp={() => {
                drag.current = null;
            }}
            onPointerCancel={() => {
                drag.current = null;
            }}
            onKeyDown={(event) => {
                if (event.key === decrease || event.key === increase) {
                    event.preventDefault();
                    resize(size + (event.key === increase ? 16 : -16));
                } else if (event.key === 'Home' || event.key === 'End') {
                    event.preventDefault();
                    resize(event.key === 'Home' ? min : max);
                }
            }}
        />
    );
}
