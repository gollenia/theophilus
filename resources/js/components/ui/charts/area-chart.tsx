'use client';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
// bklit AreaChart on native TanStack Charts (shares the cartesian kit with LineChart).
import { useEffect } from 'react';
import {useTranslation} from 'react-i18next';
import type { AreaChartProps as CoreAreaChartProps } from './core/types/cartesian';
import { CartesianChart } from './kit/cartesian/cartesian-chart';

/** Props of {@link AreaChart}. */
interface AreaChartProps extends CoreAreaChartProps<ReactNode, CSSProperties> {}

/**
 * Time-series area chart. Compose it from children: `Grid`, one or more `Area` (or `PatternArea`), `XAxis`, `YAxis`, `ChartTooltip` and the other layers.
 * It draws the filled areas with an entrance reveal and reports hover and keyboard focus through the tooltip.
 */
const AreaChart = ({
    status = 'ready',
    onPhaseChange,
    loadingLabel,
    margin,
    aspectRatio,
    className,
    ariaLabel,
    revealSignature = '',
    ...rest
}: Readonly<AreaChartProps>): ReactElement => {
    const {t} = useTranslation('dashboard');
    const loading = loadingLabel ?? t('loadingChart');
    useEffect(() => {
        onPhaseChange?.(status === 'loading' ? 'loading' : 'ready');
    }, [status, onPhaseChange]);
    return (
        <CartesianChart
            key={revealSignature}
            {...rest}
            status={status}
            loadingLabel={loading}
            margin={margin}
            aspectRatio={aspectRatio}
            className={className}
            ariaLabel={status === 'loading' ? loading : ariaLabel}
            defaultAriaLabel={status === 'loading' ? loading : t('areaChart')}
        />
    );
};

export type { AreaChartProps };
export { AreaChart };
