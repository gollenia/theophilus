import { Caption, CaptionPlugin, CaptionTextarea } from '@platejs/caption/react';
import { ImagePlugin } from '@platejs/media/react';
import { Resizable, ResizableProvider, ResizeHandle, useResizableValue } from '@platejs/resizable';
import { KEYS, type TElement } from 'platejs';
import {
    type PlateEditor,
    PlateElement,
    type PlateElementProps,
    useReadOnly,
    useSelected,
    withHOC,
} from 'platejs/react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { imageLinkUrl } from '@/components/editor/image-link';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show } from '@/routes/articles/media';

export const ImageContext = createContext<{
    workspace: Pick<WorkspaceSummary, 'slug'>;
    article: { id: number };
    onSelectImage: (editor: PlateEditor, element: TElement) => void;
} | null>(null);

const ImageElement = withHOC(ResizableProvider, function ImageElement(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(ImageContext);
    const selected = useSelected();
    const readOnly = useReadOnly();
    const width = useResizableValue('width');
    const assetId = Number(props.element.asset_id);
    const align = props.element.align === 'center' || props.element.align === 'right' ? props.element.align : 'left';
    const borderWidth = [0, 1, 2, 4].includes(Number(props.element.borderWidth))
        ? Number(props.element.borderWidth)
        : 0;
    const borderRadius =
        typeof props.element.borderRadius === 'number' && Number.isFinite(props.element.borderRadius)
            ? Math.min(100, Math.max(0, props.element.borderRadius))
            : 4;
    const link = imageLinkUrl(props.element.linkUrl);
    const image = context && Number.isInteger(assetId) && (
        <img
            loading="lazy"
            decoding="async"
            className={`block w-full max-w-full ${readOnly && link ? '' : 'cursor-pointer'} ${selected ? 'ring-4 ring-ring/25' : ''}`}
            style={{
                borderWidth,
                borderStyle: 'solid',
                borderColor: 'var(--border)',
                borderRadius: borderRadius === 100 ? '50%' : borderRadius,
            }}
            src={show.url(
                { workspace: context.workspace, article: context.article, mediaAsset: assetId },
                { query: { size: 'content' } },
            )}
            alt={String(props.element.alt ?? '')}
        />
    );
    function selectImage() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        context?.onSelectImage(props.editor, props.element);
    }
    return (
        <PlateElement {...props}>
            <figure contentEditable={false} className="my-3">
                {image && (
                    <Resizable
                        className={`relative ${align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : ''}`}
                        options={{ align, minWidth: 80, maxWidth: '100%', readOnly }}
                    >
                        {readOnly && link ? (
                            <a href={link} aria-label={String(props.element.alt || tEditor('openImageLink'))}>
                                {image}
                            </a>
                        ) : (
                            <button
                                type="button"
                                className="block w-full"
                                aria-label={tEditor('openImageProperties')}
                                onClick={selectImage}
                            >
                                {image}
                            </button>
                        )}
                        {!readOnly && (
                            <ResizeHandle
                                options={{ direction: 'right' }}
                                className="absolute inset-y-0 right-0 flex w-4 cursor-ew-resize touch-none items-center justify-center"
                                aria-label={tEditor('resizeImage')}
                            >
                                <span className="h-10 w-1 rounded-full bg-white/80 shadow-sm" />
                            </ResizeHandle>
                        )}
                    </Resizable>
                )}
                {image && (
                    <Caption
                        style={{ width }}
                        className={`mt-2 max-w-full ${align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : ''}`}
                    >
                        <CaptionTextarea
                            aria-label={tEditor('caption')}
                            placeholder={tEditor('addCaption')}
                            readOnly={readOnly}
                            className="w-full resize-none border-0 bg-transparent p-0 text-center text-sm text-muted-foreground outline-none placeholder:text-muted-foreground/60"
                        />
                    </Caption>
                )}
            </figure>
            {props.children}
        </PlateElement>
    );
});

export const ImageKit = [
    ImagePlugin.withComponent(ImageElement),
    CaptionPlugin.configure({ options: { query: { allow: [KEYS.img] } } }),
];
