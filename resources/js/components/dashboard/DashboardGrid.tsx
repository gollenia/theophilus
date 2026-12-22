import {
    Children,
    cloneElement,
    type Dispatch,
    isValidElement,
    type ReactElement,
    type ReactNode,
    type SetStateAction,
    useEffect,
    useMemo,
    useState,
} from 'react';
import GridLayout, { useContainerWidth } from 'react-grid-layout';
import type { Layout } from 'react-grid-layout/core';
import { useTranslation } from 'react-i18next';
import 'react-grid-layout/css/styles.css';
import {
    dashboardDragConstraints,
    dashboardGridGap,
    dashboardGridMaxHeight,
    dashboardGridPositionStrategy,
    dashboardGridWidth,
    dashboardHorizontalPosition,
    dashboardPresentation,
} from './dashboardGridLayout';

type GridWidget = { id: string; type: string; x: number; y: number; w: number; h: number; grid_version?: number };
export function DashboardGrid<T extends GridWidget>({
    widgets,
    setWidgets,
    editing,
    children,
}: {
    widgets: T[];
    setWidgets: Dispatch<SetStateAction<T[]>>;
    editing: boolean;
    children: ReactNode;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const { width, containerRef, mounted } = useContainerWidth();
    const [showOriginal, setShowOriginal] = useState(false);
    const { compact, originalColumns: columns, items } = dashboardPresentation(widgets, width);
    useEffect(() => {
        if (!editing || !compact) setShowOriginal(false);
    }, [editing, compact]);
    const content = Children.toArray(children);
    const gridWidth = dashboardGridWidth(columns);
    const positionStrategy = useMemo(() => dashboardGridPositionStrategy(gridWidth), [gridWidth]);
    const mobileContentWidgets = [
        'workspaces',
        'bible',
        'weather',
        'mini_calendar',
        'tasks',
        'clock',
        'bookmarks',
        'recent',
        'newest',
        'text',
        'hex_converter',
    ];
    const updateLayout = (layout: Layout) => {
        if (editing)
            setWidgets((items) => {
                const next = items.map((item) => {
                    const position = layout.find((p) => p.i === item.id);
                    return position
                        ? {
                              ...item,
                              x: position.x,
                              y: position.y,
                              w: position.w,
                              h: position.h,
                              grid_version: 3,
                          }
                        : item;
                });
                return next.every(
                    (item, index) =>
                        item.x === items[index].x &&
                        item.y === items[index].y &&
                        item.w === items[index].w &&
                        item.h === items[index].h &&
                        item.grid_version === items[index].grid_version,
                )
                    ? items
                    : next;
            });
    };
    return (
        <div
            ref={containerRef}
            className={`@container w-full min-w-0 [&_.react-grid-item.react-draggable-dragging]:[--dashboard-snap-step:24px] [&_.react-grid-item.resizing]:[--dashboard-resize-height-step:24px] [&_.react-grid-item.resizing]:[--dashboard-resize-width-step:24px] [&_.react-grid-placeholder]:rounded-lg [&_.react-grid-placeholder]:border [&_.react-grid-placeholder]:border-sky-300/25! [&_.react-grid-placeholder]:bg-sky-500/3! [&_.react-grid-placeholder]:opacity-100! [&_.react-resizable-handle]:z-20 [&_.react-resizable-handle]:touch-none [&_.react-resizable-handle]:opacity-100! [&_.react-resizable-handle]:text-sky-500 [&_.react-resizable-handle::after]:size-2! [&_.react-resizable-handle::after]:rounded-br-sm [&_.react-resizable-handle::after]:border-sky-500! [&_.react-resizable-handle-s]:right-0! [&_.react-resizable-handle-s]:left-auto! [&_.react-resizable-handle-s]:ml-0! [&_.react-resizable-handle-s]:transform-none!`}
        >
            {mounted && editing && compact && widgets.length > 0 && (
                <button
                    type="button"
                    className="mb-2 text-sm underline underline-offset-4"
                    onClick={() => setShowOriginal(!showOriginal)}
                >
                    {showOriginal ? tDash('compact') : tDash('editLayout')}
                </button>
            )}
            {mounted && compact && !(editing && showOriginal) ? (
                <div
                    className="grid grid-cols-1 @min-[640px]:grid-cols-2"
                    style={{ gap: dashboardGridGap, padding: dashboardGridGap }}
                >
                    {items.map(({ index, full }) => {
                        const child = content[index];
                        if (!isValidElement(child)) return child;
                        const widget = widgets[index];
                        const height = Math.max(0, (widget.h - 1) * dashboardGridGap);
                        return cloneElement(child as ReactElement<{ style?: React.CSSProperties }>, {
                            style: {
                                position: 'relative',
                                minWidth: 0,
                                gridColumn: full ? '1 / -1' : undefined,
                                ...(mobileContentWidgets.includes(widget.type) ? { minHeight: height } : { height }),
                            },
                        });
                    })}
                </div>
            ) : (
                mounted && (
                    <div className={compact ? 'overflow-x-auto' : undefined}>
                        <GridLayout
                            width={gridWidth}
                            positionStrategy={positionStrategy}
                            constraints={dashboardDragConstraints}
                            style={
                                editing
                                    ? {
                                          backgroundImage:
                                              'radial-gradient(circle, color-mix(in oklab, var(--muted-foreground) 32%, transparent) 1px, transparent 1px)',
                                          backgroundSize: `${dashboardGridGap * 2}px ${dashboardGridGap * 2}px`,
                                          backgroundPosition: `${dashboardGridGap}px ${dashboardGridGap}px`,
                                      }
                                    : undefined
                            }
                            layout={widgets.map((w) => ({
                                i: w.id,
                                x: dashboardHorizontalPosition(w, columns).x,
                                y: w.y,
                                w: dashboardHorizontalPosition(w, columns).w,
                                h: w.h,
                                minW: 2,
                                minH: 2,
                                maxH: dashboardGridMaxHeight,
                            }))}
                            gridConfig={{ cols: columns, rowHeight: 0, margin: [dashboardGridGap, dashboardGridGap] }}
                            dragConfig={{ enabled: editing, cancel: '.widget-remove' }}
                            resizeConfig={{
                                enabled: editing,
                                handles: ['se'],
                            }}
                            onDragStop={updateLayout}
                            onResizeStop={updateLayout}
                        >
                            {children}
                        </GridLayout>
                    </div>
                )
            )}
        </div>
    );
}
