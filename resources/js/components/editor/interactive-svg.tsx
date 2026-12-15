import type { BaseComponentProps } from '@json-render/react';

const colors = {
    none: 'none',
    current: 'currentColor',
    neutral: '#737373',
    red: '#ef4444',
    orange: '#f97316',
    amber: '#f59e0b',
    yellow: '#eab308',
    green: '#22c55e',
    teal: '#14b8a6',
    sky: '#0ea5e9',
    blue: '#3b82f6',
    indigo: '#6366f1',
    violet: '#8b5cf6',
    pink: '#ec4899',
} as const;
export type SvgColor = keyof typeof colors;
type BaseShape = { id: string; fill?: SvgColor; stroke?: SvgColor; strokeWidth?: number; rotation?: number };
export type InteractiveSvgShape = BaseShape &
    (
        | { type: 'circle'; cx: number; cy: number; r: number }
        | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
        | { type: 'polyline' | 'polygon'; points: { x: number; y: number }[]; originX?: number; originY?: number }
        | { type: 'rect'; x: number; y: number; width: number; height: number }
        | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
        | { type: 'text'; x: number; y: number; text: string; fontSize?: number }
    );
type SvgProps = { label: string; width: number; height: number; shapes: InteractiveSvgShape[] };
const num = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(-100000, Math.min(100000, value)) : 0;
const color = (value: SvgColor | undefined, fallback: SvgColor) =>
    value && Object.hasOwn(colors, value) ? colors[value] : colors[fallback];

export function InteractiveSvg({ props }: BaseComponentProps<SvgProps>) {
    return (
        <svg
            role="img"
            aria-label={props.label}
            viewBox={`0 0 ${props.width} ${props.height}`}
            className="h-auto w-full max-w-2xl overflow-hidden"
        >
            {props.shapes.map((shape) => {
                const center =
                    shape.type === 'circle' || shape.type === 'ellipse'
                        ? [num(shape.cx), num(shape.cy)]
                        : shape.type === 'line'
                          ? [num(shape.x1), num(shape.y1)]
                          : shape.type === 'polyline' || shape.type === 'polygon'
                            ? [num(shape.originX), num(shape.originY)]
                            : 'x' in shape
                              ? [num(shape.x), num(shape.y)]
                              : [0, 0];
                const attributes = {
                    fill: color(shape.fill, shape.type === 'text' ? 'current' : 'none'),
                    stroke: color(shape.stroke, shape.type === 'text' ? 'none' : 'current'),
                    strokeWidth: Math.max(0, num(shape.strokeWidth ?? 1)),
                    transform: `rotate(${num(shape.rotation)} ${center[0]} ${center[1]})`,
                };
                switch (shape.type) {
                    case 'circle':
                        return (
                            <circle
                                key={shape.id}
                                {...attributes}
                                cx={num(shape.cx)}
                                cy={num(shape.cy)}
                                r={Math.max(0, num(shape.r))}
                            />
                        );
                    case 'ellipse':
                        return (
                            <ellipse
                                key={shape.id}
                                {...attributes}
                                cx={num(shape.cx)}
                                cy={num(shape.cy)}
                                rx={Math.max(0, num(shape.rx))}
                                ry={Math.max(0, num(shape.ry))}
                            />
                        );
                    case 'polyline':
                    case 'polygon': {
                        const points = shape.points.map((point) => `${num(point.x)},${num(point.y)}`).join(' ');
                        return shape.type === 'polygon' ? (
                            <polygon key={shape.id} {...attributes} points={points} />
                        ) : (
                            <polyline key={shape.id} {...attributes} points={points} />
                        );
                    }
                    case 'rect':
                        return (
                            <rect
                                key={shape.id}
                                {...attributes}
                                x={num(shape.x)}
                                y={num(shape.y)}
                                width={Math.max(0, num(shape.width))}
                                height={Math.max(0, num(shape.height))}
                            />
                        );
                    case 'line':
                        return (
                            <line
                                key={shape.id}
                                {...attributes}
                                x1={num(shape.x1)}
                                y1={num(shape.y1)}
                                x2={num(shape.x2)}
                                y2={num(shape.y2)}
                            />
                        );
                    case 'text':
                        return (
                            <text
                                key={shape.id}
                                {...attributes}
                                x={num(shape.x)}
                                y={num(shape.y)}
                                fontSize={Math.max(1, num(shape.fontSize ?? 12))}
                            >
                                {shape.text}
                            </text>
                        );
                }
                return null;
            })}
        </svg>
    );
}
