import { treeLayout } from '@tanstack/charts/hierarchy/tree';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { workspaceColor } from '@/lib/color-palette';
import { type Branch, type Entry, levelColor, type Options } from './model';

function layout(items: Branch[], direction: Options['direction'], width: number, height: number) {
    const rows: { id: string; parentId: string | null; entry?: Entry }[] = [{ id: 'root', parentId: null }];
    function visit(nodes: Branch[], parentId: string) {
        for (const node of nodes) {
            rows.push({ id: node.id, parentId, entry: node.data });
            visit(node.children, node.id);
        }
    }
    visit(items, 'root');
    const { nodes } = treeLayout(rows, { id: 'id', parentId: 'parentId', orientation: 'left' });
    const low = Math.min(...nodes.map((n) => n.y));
    const span = Math.max(...nodes.map((n) => n.y)) - low + 1;
    // The synthetic root only needs room for a dot, not a full text label.
    const inset = direction === 'horizontal' ? width / 2 - 28 : height / 2 - 20;
    const points = nodes.map((node) => {
        const angle = ((node.y - low) * 2 * Math.PI) / span;
        const radius = node.depth * Math.max(Math.SQRT2, span / 4);
        const horizontal = direction === 'horizontal';
        const x = direction === 'radial' ? radius * Math.sin(angle) : horizontal ? node.depth : -node.y;
        const y = direction === 'radial' ? -radius * Math.cos(angle) : horizontal ? -node.y : node.depth;
        return {
            id: node.id,
            parentId: node.parentId,
            entry: node.data?.entry,
            x: x * width - (horizontal && node.depth ? inset : 0),
            y: y * height - (direction === 'vertical' && node.depth ? inset : 0),
        };
    });
    const xs = points.map((p) => p.x),
        ys = points.map((p) => p.y);
    const left = Math.min(...xs) + (direction === 'horizontal' ? width / 2 - 8 : 0),
        top = Math.min(...ys) + (direction === 'vertical' ? height / 2 - 8 : 0);
    for (const p of points) {
        p.x += width / 2 - left;
        p.y += height / 2 - top;
    }
    return {
        points: new Map(points.map((p) => [p.id, p])),
        width: Math.max(...xs) - left + width,
        height: Math.max(...ys) - top + height,
    };
}

export function OutlineDiagram({
    items,
    options,
    gap,
    render,
}: {
    items: Branch[];
    options: Options;
    gap: number;
    render: (entry: Entry) => ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState(68);
    useLayoutEffect(() => {
        const labels = Array.from(ref.current?.querySelectorAll<HTMLElement>('[data-outline-node]') ?? []);
        const observer = new ResizeObserver(() => setHeight(Math.max(40, ...labels.map((n) => n.offsetHeight))));
        for (const label of labels) observer.observe(label);
        return () => observer.disconnect();
    }, [items]);
    const diagram = layout(items, options.direction, 194 + gap * 2, height + gap * 2);
    const points = Array.from(diagram.points.values());
    return (
        <div className="max-w-full overflow-x-auto">
            <div ref={ref} className="relative mx-auto" style={{ width: diagram.width, height: diagram.height }}>
                {options.lines && (
                    <svg
                        aria-hidden="true"
                        className="absolute inset-0 stroke-neutral-300 dark:stroke-neutral-700"
                        width={diagram.width}
                        height={diagram.height}
                    >
                        {points.map((p) => {
                            const parent = p.parentId && diagram.points.get(p.parentId);
                            return parent ? (
                                <line key={p.id} x1={parent.x} y1={parent.y} x2={p.x} y2={p.y} strokeWidth={1.5} />
                            ) : null;
                        })}
                    </svg>
                )}
                {points.map(({ id, x, y, entry }) =>
                    entry ? (
                        <div
                            key={id}
                            data-outline-node=""
                            className="absolute w-[184px] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-neutral-300 bg-background p-2 text-sm dark:border-neutral-700"
                            style={{ left: x, top: y }}
                        >
                            <span
                                aria-hidden
                                className="absolute top-1/2 -left-1 size-2 -translate-y-1/2 rounded-full"
                                style={{ backgroundColor: workspaceColor(levelColor(options, entry.level)) }}
                            />
                            {render(entry)}
                        </div>
                    ) : options.lines ? (
                        <span
                            key={id}
                            aria-hidden
                            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400"
                            style={{ left: x, top: y }}
                        />
                    ) : null,
                )}
            </div>
        </div>
    );
}
