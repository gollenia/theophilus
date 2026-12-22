import { Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { getChartSettings, getManualChartData } from '@/components/editor/chart-block-data';
import { ChartBlockPreview } from '@/components/editor/chart-block-preview';
import { ImageContext } from '@/components/editor/plugins/image-kit';
import { Button } from '@/components/ui/button';

export const ChartBlockContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});
function ChartBlock(props: PlateElementProps) {
    const { t: tDashboard } = useTranslation('dashboard');
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectChart = useContext(ChartBlockContext);
    const imageContext = useContext(ImageContext);
    const element = props.element;
    function select() {
        const path = props.editor.api.findPath(element);
        if (path) props.editor.tf.select(path);
        selectChart(props.editor, element);
    }
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="group/chart relative">
                <ChartBlockPreview
                    workspace={imageContext?.workspace.slug}
                    source={element.source === 'collection' ? 'collection' : 'manual'}
                    collectionId={typeof element.collectionId === 'number' ? element.collectionId : null}
                    settings={getChartSettings(element.settings)}
                    manual={getManualChartData(element.manualData, tDashboard)}
                />
                {!readOnly && (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={tEditor('editChartInInspector')}
                        title={tEditor('editInInspector')}
                        className="absolute top-0 right-0 bg-background/80 opacity-0 focus-visible:opacity-100 group-hover/chart:opacity-100"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={select}
                    >
                        <Pencil />
                    </Button>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const ChartBlockKit = [
    createPlatePlugin({ key: 'chart', node: { isElement: true, isVoid: true } }).withComponent(ChartBlock),
];
