export const dashboardGridGap = 12;
export const dashboardGridMaxHeight = 104;

/** Convert the former 50px rows and 12px gaps to a 12px grid. */
export function normalizeDashboardLayout<T extends { y: number; h: number; grid_version?: number }>(widgets: T[]): T[] {
    return widgets.map((widget) =>
        widget.grid_version === 2
            ? widget
            : {
                  ...widget,
                  y: Math.round((widget.y * 62) / dashboardGridGap),
                  h: Math.max(2, Math.round((widget.h * 62) / dashboardGridGap)),
                  grid_version: 2,
              },
    );
}
