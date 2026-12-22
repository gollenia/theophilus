import { createSlatePlugin } from 'platejs';
import { createContext, type ReactNode, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { type Annotation, annotationColor } from '@/components/editor/annotations';
import { type BlockMarker, BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';

export const StaticAnnotationsContext = createContext<Annotation[]>([]);
export const StaticMarginsContext = createContext(false);

function Notes({ items }: { items: Annotation[] }) {
    const { t: tEditor } = useTranslation('editor');

    if (!items.length) return null;
    return (
        <aside aria-label={tEditor('marginNotes')} className="space-y-1">
            {items.map((item) => (
                <div
                    key={item.id}
                    className={`whitespace-pre-wrap break-words border-l-2 px-3 py-1 text-xs font-['AnnotationExcalifont',sans-serif] ${annotationColor(item.annotation_color).border}`}
                >
                    {item.body}
                </div>
            ))}
        </aside>
    );
}

function BlockMargins({
    blockId,
    marker,
    children,
}: {
    blockId: string;
    marker: BlockMarker | null;
    children: ReactNode;
}) {
    const annotations = useContext(StaticAnnotationsContext);
    const hasMargins = useContext(StaticMarginsContext);
    if (!hasMargins) return children;
    const items = annotations.filter((item) => item.block_id === blockId);

    return (
        <div
            className={`grid min-w-0 grid-cols-[minmax(0,1fr)_2rem] gap-x-1 ${annotations.length ? 'lg:grid-cols-[minmax(0,1fr)_12rem] lg:gap-x-6' : ''}`}
        >
            <div className="min-w-0">{children}</div>
            <div className="min-w-0">
                {marker && <BlockMarkerIcon marker={marker} />}
                <div className="hidden lg:block">
                    <Notes items={items} />
                </div>
            </div>
            {items.length > 0 && (
                <div className="col-span-2 mt-1 lg:hidden">
                    <Notes items={items} />
                </div>
            )}
        </div>
    );
}

export const BaseAnnotations = createSlatePlugin({
    key: 'static_annotations',
    render: {
        aboveNodes: ({ element, path }) => {
            if (path?.length !== 1) return;
            const blockId = typeof element.id === 'string' ? element.id : '';
            const marker = readBlockMarker(element);
            return ({ children }) => (
                <BlockMargins blockId={blockId} marker={marker}>
                    {children}
                </BlockMargins>
            );
        },
    },
});
