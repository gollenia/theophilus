import {
    gridBounds,
    type LayoutConstraint,
    minMaxSize,
    type PositionStrategy,
    snapToGrid,
    transformStrategy,
} from 'react-grid-layout/core';

export const dashboardGridGap = 12;
export const dashboardGridMaxHeight = 104;
export const dashboardGridMaxColumns = 512;

function snapWidgetSize(value: number, min: number, max: number): number {
    const minStep = Math.ceil(min / 2) * 2;
    const maxStep = Math.floor(max / 2) * 2;
    if (maxStep < minStep) return Math.max(min, Math.min(value, max));
    return Math.max(minStep, Math.min(Math.round(value / 2) * 2, maxStep));
}

export const dashboardDragConstraints: LayoutConstraint[] = [
    snapToGrid(2),
    {
        name: 'dashboardDragBounds',
        constrainPosition: (item, x, y, { cols, maxRows }) => ({
            x: Math.max(0, Math.min(x, Math.floor((cols - item.w) / 2) * 2)),
            y: Math.max(0, Math.min(y, Math.floor((maxRows - item.h) / 2) * 2)),
        }),
    },
    gridBounds,
    minMaxSize,
    {
        name: 'dashboardResizeGrid',
        constrainSize: (item, w, h, handle, { cols, maxRows }) => ({
            w:
                handle.includes('e') || handle.includes('w')
                    ? snapWidgetSize(
                          w,
                          item.minW ?? 1,
                          Math.min(item.maxW ?? Infinity, handle.includes('w') ? item.x + item.w : cols - item.x),
                      )
                    : w,
            h:
                handle.includes('s') || handle.includes('n')
                    ? snapWidgetSize(
                          h,
                          item.minH ?? 1,
                          Math.min(item.maxH ?? Infinity, handle.includes('n') ? item.y + item.h : maxRows - item.y),
                      )
                    : h,
        }),
    },
];

export function dashboardGridPositionStrategy(gridWidth: number): PositionStrategy {
    return {
        ...transformStrategy,
        calcStyle(position) {
            const step = `var(--dashboard-snap-step, ${dashboardGridGap}px)`;
            const snap = (value: number) =>
                `round(nearest, round(nearest, calc(${value}px - ${dashboardGridGap}px), ${dashboardGridGap}px), ${step})`;
            const maxX = Math.max(0, gridWidth - position.width - 2 * dashboardGridGap);
            const left = `calc(${dashboardGridGap}px + clamp(0px, ${snap(position.left)}, round(down, ${maxX}px, ${step})))`;
            const top = `calc(${dashboardGridGap}px + max(0px, ${snap(position.top)}))`;
            const size = (value: number, axis: string) =>
                `calc(round(nearest, round(nearest, calc(${value}px + ${dashboardGridGap}px), ${dashboardGridGap}px), var(--dashboard-resize-${axis}-step, ${dashboardGridGap}px)) - ${dashboardGridGap}px)`;
            return {
                ...transformStrategy.calcStyle(position),
                transform: `translate(${left}, ${top})`,
                width: size(position.width, 'width'),
                height: size(position.height, 'height'),
            };
        },
    };
}

export function dashboardColumns(width: number): number {
    return Math.max(2, Math.min(dashboardGridMaxColumns, Math.floor(width / dashboardGridGap) - 1));
}

export function dashboardGridWidth(columns: number): number {
    return (columns + 1) * dashboardGridGap;
}

export function dashboardHorizontalPosition(
    widget: { x: number; w: number; grid_version?: number },
    columns: number,
): { x: number; w: number } {
    const isFineGrid = widget.grid_version === 3;
    const width = Math.max(2, Math.min(columns, isFineGrid ? widget.w : Math.round((widget.w / 12) * columns)));
    const x = isFineGrid ? widget.x : Math.round((widget.x / 12) * columns);
    return { x: Math.max(0, Math.min(columns - width, x)), w: width };
}

/** Convert the former 50px rows and 12px gaps to a 12px grid. */
export function normalizeDashboardLayout<T extends { y: number; h: number; grid_version?: number }>(widgets: T[]): T[] {
    return widgets.map((widget) =>
        widget.grid_version === 2 || widget.grid_version === 3
            ? widget
            : {
                  ...widget,
                  y: Math.round((widget.y * 62) / dashboardGridGap),
                  h: Math.max(2, Math.round((widget.h * 62) / dashboardGridGap)),
                  grid_version: 2,
              },
    );
}

type DashboardItem = { type: string; x: number; y: number; w: number; grid_version?: number };

export function dashboardPresentation(widgets: DashboardItem[], width: number) {
    // Fine-grid coordinates are absolute. Older widgets occupy a fraction of the available width.
    const required = widgets.reduce((max, widget) => {
        if (widget.grid_version === 3) return Math.max(max, dashboardGridWidth(widget.x + widget.w));
        const minWidth =
            widget.type === 'collection_table' ? 420 : widget.type === 'chart' || widget.type === 'map' ? 320 : 216;
        return Math.max(max, dashboardGridWidth(Math.ceil((minWidth + dashboardGridGap) / Math.max(1, widget.w))));
    }, 640);
    const originalWidth = Math.max(width, required);
    const originalColumns = dashboardColumns(originalWidth);
    const items = widgets.map((widget, index) => {
        const { x, w } = dashboardHorizontalPosition(widget, originalColumns);
        const full =
            ['heading', 'greeting_heading', 'divider', 'spacer', 'map', 'chart', 'collection_table'].includes(
                widget.type,
            ) || w > originalColumns / 2;
        return { index, x, y: widget.y, full };
    });
    const compact = width < required;
    if (compact) items.sort((a, b) => a.y - b.y || a.x - b.x);
    return { compact, originalColumns, items };
}
