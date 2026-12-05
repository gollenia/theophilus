import type { ChartEnv, ChartInput } from '../chart/controller';
import type { PlotController } from '../plot/controller';
import { createPlotController } from '../plot/controller';
import type { GanttProps } from './definition';
import { ganttFamily } from './definition';

export type { GanttProps } from './definition';

export const createGanttController = (env: ChartEnv, initial: ChartInput<GanttProps>): PlotController<GanttProps> =>
    createPlotController(env, initial, ganttFamily());
