'use client';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
// bklit LineChart on native TanStack Charts: children are config carriers,
// compiled by the shared cartesian kit into one defineChart definition.
import { useEffect } from 'react';
import {useTranslation} from 'react-i18next';
import type { LineChartProps as CoreLineChartProps } from './core/types/cartesian';
import { CartesianChart } from './kit/cartesian/cartesian-chart';

/** Props of {@link LineChart}. */
export interface LineChartProps extends CoreLineChartProps<ReactNode, CSSProperties> {}

/**
 * Time-series line chart. Compose it from children: `Grid`, one or more `Line`, `XAxis`, `YAxis`, `ChartTooltip` and the other layers.
 * It draws the lines with an entrance reveal and reports hover and keyboard focus through the tooltip.
 */
export const LineChart = ({
    status = 'ready',
    onPhaseChange,
    loadingLabel,
    margin,
    aspectRatio,
    className,
    ariaLabel,
    revealSignature = '',
    ...rest
}: Readonly<LineChartProps>): ReactElement => {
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
            defaultAriaLabel={status === 'loading' ? loading : t('lineChart')}
        />
    );
};
