import type { ChartEnv, ChartInput } from '../chart/controller';
import type { PlotController } from '../plot/controller';
import { createPlotController } from '../plot/controller';
import type { ErrorBarInput } from './definition';
import { errorBarFamily } from './definition';

export type { ErrorBarInput } from './definition';

export const createErrorBarController = (
    env: ChartEnv,
    initial: ChartInput<ErrorBarInput>,
): PlotController<ErrorBarInput> => createPlotController(env, initial, errorBarFamily());
