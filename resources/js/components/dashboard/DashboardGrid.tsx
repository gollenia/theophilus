import { GripHorizontal, GripVertical } from 'lucide-react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import GridLayout, { useContainerWidth } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import { dashboardGridGap, dashboardGridMaxHeight } from './dashboardGrid';

type GridWidget = { id: string; x: number; y: number; w: number; h: number };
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
    return (
        <div ref={containerRef}>
            {mounted && (
                <GridLayout
                    width={width}
                    layout={widgets.map((w, index) => ({
                        i: w.id,
                        x: narrow ? 0 : w.x,
                        y: narrow ? widgets.slice(0, index).reduce((sum, item) => sum + item.h, 0) : w.y,
                        w: narrow ? 12 : w.w,
                        h: w.h,
                        minW: 1,
                        minH: 2,
                        maxH: dashboardGridMaxHeight,
                    }))}
                    gridConfig={{ cols: 12, rowHeight: 0, margin: [dashboardGridGap, dashboardGridGap] }}
                    dragConfig={{ enabled: editing && !narrow, handle: '.widget-handle' }}
                    resizeConfig={{
                        enabled: editing,
                        handles: narrow ? ['s'] : ['e', 's'],
                        handleComponent: (axis, ref) => (
                            <span
                                ref={ref}
                                aria-hidden="true"
                                className="react-resizable-handle z-20 flex touch-none items-center justify-center after:hidden"
                                style={{
                                    opacity: 1,
                                    ...(axis === 's'
                                        ? { bottom: 0, left: '50%', marginLeft: -10, cursor: 'ns-resize' }
                                        : { right: 0, top: '50%', marginTop: -10, cursor: 'ew-resize' }),
                                }}
                            >
                                <span
                                    className={`flex items-center justify-center rounded-xs border border-border bg-border text-muted-foreground ${axis === 's' ? 'h-3 w-4' : 'h-4 w-3'}`}
                                >
                                    {axis === 's' ? (
                                        <GripHorizontal className="size-2.5" />
                                    ) : (
                                        <GripVertical className="size-2.5" />
                                    )}
                                </span>
                            </span>
                        ),
                    }}
                    onLayoutChange={(layout) => {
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
                                          }
                                        : item;
                                });
                                return next.every(
                                    (item, index) =>
                                        item.x === items[index].x &&
                                        item.y === items[index].y &&
                                        item.w === items[index].w &&
                                        item.h === items[index].h,
                                )
                                    ? items
                                    : next;
                            });
                    }}
                >
                    {children}
                </GridLayout>
            )}
        </div>
    );
}
