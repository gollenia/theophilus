import { createSlatePlugin } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { getChartSettings, getManualChartData } from '@/components/editor/chart-block-data';
import { ChartBlockPreview } from '@/components/editor/chart-block-preview';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';

function ChartBlockStatic(props: SlateElementProps) {
    const { t: tDashboard } = useTranslation('dashboard');
    const context = useContext(StaticImageContext);
    const element = props.element;
    return (
        <SlateElement {...props} className="my-3">
            <ChartBlockPreview
                workspace={context?.workspace.slug}
                source={element.source === 'collection' ? 'collection' : 'manual'}
                collectionId={typeof element.collectionId === 'number' ? element.collectionId : null}
                settings={getChartSettings(element.settings)}
                manual={getManualChartData(element.manualData, tDashboard)}
            />
            {props.children}
        </SlateElement>
    );
}
export const BaseChartBlockKit = [
    createSlatePlugin({ key: 'chart', node: { isElement: true, isVoid: true } }).withComponent(ChartBlockStatic),
];
