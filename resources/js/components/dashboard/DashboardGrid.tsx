import {
    Children,
    cloneElement,
    type Dispatch,
    isValidElement,
    type ReactElement,
    type ReactNode,
    type SetStateAction,
    useMemo,
} from 'react';
import GridLayout, { useContainerWidth } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import {
    dashboardColumns,
    dashboardDragConstraints,
    dashboardGridGap,
    dashboardGridMaxHeight,
    dashboardGridPositionStrategy,
    dashboardGridWidth,
    dashboardHorizontalPosition,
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
    const { width, containerRef, mounted } = useContainerWidth();
    const narrow = width < 640;
    const columns = dashboardColumns(width);
    const gridWidth = dashboardGridWidth(columns);
    const positionStrategy = useMemo(() => dashboardGridPositionStrategy(gridWidth), [gridWidth]);
    const mobileContentWidgets = ['workspaces', 'bookmarks', 'recent', 'newest', 'text', 'hex_converter'];
    return (
        <div
            ref={containerRef}
            className={`[&_.react-grid-item.react-draggable-dragging]:[--dashboard-snap-step:24px] [&_.react-grid-item.resizing]:[--dashboard-resize-height-step:24px] ${narrow ? '' : '[&_.react-grid-item.resizing]:[--dashboard-resize-width-step:24px]'} [&_.react-grid-placeholder]:rounded-lg [&_.react-grid-placeholder]:border [&_.react-grid-placeholder]:border-sky-300/25! [&_.react-grid-placeholder]:bg-sky-500/3! [&_.react-grid-placeholder]:opacity-100! [&_.react-resizable-handle]:z-20 [&_.react-resizable-handle]:touch-none [&_.react-resizable-handle]:opacity-100! [&_.react-resizable-handle]:text-sky-500 [&_.react-resizable-handle::after]:size-2! [&_.react-resizable-handle::after]:rounded-br-sm [&_.react-resizable-handle::after]:border-sky-500! [&_.react-resizable-handle-s]:right-0! [&_.react-resizable-handle-s]:left-auto! [&_.react-resizable-handle-s]:ml-0! [&_.react-resizable-handle-s]:transform-none!`}
        >
            {mounted && narrow && !editing ? (
                <div className="flex flex-col" style={{ gap: dashboardGridGap, padding: dashboardGridGap }}>
                    {Children.toArray(children).map((child, index) => {
                        if (!isValidElement(child)) return child;
                        const widget = widgets[index];
                        const height = Math.max(0, (widget.h - 1) * dashboardGridGap);
                        return cloneElement(child as ReactElement<{ style?: React.CSSProperties }>, {
                            style: mobileContentWidgets.includes(widget.type) ? { minHeight: height } : { height },
                        });
                    })}
                </div>
            ) : (
                mounted && (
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
                        layout={widgets.map((w, index) => ({
                            i: w.id,
                            x: narrow ? 0 : dashboardHorizontalPosition(w, columns).x,
                            y: narrow ? widgets.slice(0, index).reduce((sum, item) => sum + item.h, 0) : w.y,
                            w: narrow ? columns : dashboardHorizontalPosition(w, columns).w,
                            h: w.h,
                            minW: 2,
                            minH: 2,
                            maxH: dashboardGridMaxHeight,
                        }))}
                        gridConfig={{ cols: columns, rowHeight: 0, margin: [dashboardGridGap, dashboardGridGap] }}
                        dragConfig={{ enabled: editing && !narrow, cancel: '.widget-remove' }}
                        resizeConfig={{
                            enabled: editing,
                            handles: narrow ? ['s'] : ['se'],
                        }}
                        onDragStop={(layout) => {
                            if (editing && !narrow)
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
                                    return next;
                                });
                        }}
                        onResizeStop={(layout) => {
                            if (editing)
                                setWidgets((items) => {
                                    const next = items.map((item) => {
                                        const position = layout.find((p) => p.i === item.id);
                                        return position
                                            ? {
                                                  ...item,
                                                  x: narrow ? item.x : position.x,
                                                  y: narrow ? item.y : position.y,
                                                  w: narrow ? item.w : position.w,
                                                  h: position.h,
                                                  grid_version: narrow ? item.grid_version : 3,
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
                        }}
                    >
                        {children}
                    </GridLayout>
                )
            )}
        </div>
    );
}
