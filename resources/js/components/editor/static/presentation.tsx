import { BaseFontColorPlugin } from '@platejs/basic-styles';
import { createSlatePlugin, type Value } from 'platejs';
import { createStaticEditor, SlateElement, type SlateElementProps } from 'platejs/static';
import { type CSSProperties, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import type { Annotation } from '@/components/editor/annotations';
import { readBlockMarker } from '@/components/editor/block-marker';
import { blockReferenceDesign } from '@/components/editor/block-reference-design';
import { BlockReferenceDisplay } from '@/components/editor/block-reference-display';
import { BaseChildPagesKit } from '@/components/editor/child-pages';
import { pdfExportValue } from '@/components/editor/pdf-export-value';
import { PropertyBlockDataContext } from '@/components/editor/property-block';
import {
    BaseAnnotations,
    StaticAnnotationsContext,
    StaticMarginsContext,
} from '@/components/editor/static/annotation-base-kit';
import { BaseAudioBlockKit } from '@/components/editor/static/audio-block-base-kit';
import { BaseBasicBlocksKit } from '@/components/editor/static/basic-blocks-base-kit';
import { BaseBasicMarksKit } from '@/components/editor/static/basic-marks-base-kit';
import { BaseBibleKit } from '@/components/editor/static/bible-base-kit';
import { BaseBlockMarker } from '@/components/editor/static/block-marker-base-kit';
import { BaseChartBlockKit } from '@/components/editor/static/chart-block-base-kit';
import { EditorStatic } from '@/components/editor/static/editor-static';
import { BaseExcalidrawKit } from '@/components/editor/static/excalidraw-base-kit';
import { BaseFileBlockKit } from '@/components/editor/static/file-block-base-kit';
import { BaseFootnoteKit } from '@/components/editor/static/footnote-base-kit';
import { BaseImageKit, StaticImageContext } from '@/components/editor/static/image-base-kit';
import { BaseInteractiveKit } from '@/components/editor/static/interactive-base-kit';
import { BaseLinkKit } from '@/components/editor/static/link-base-kit';
import { BaseListKit } from '@/components/editor/static/list-base-kit';
import { BaseMermaidKit } from '@/components/editor/static/mermaid-base-kit';
import { BaseMusicKit } from '@/components/editor/static/music-base-kit';
import { BaseOtherKit } from '@/components/editor/static/other-base-kit';
import { BaseOutlineKit } from '@/components/editor/static/outline-base-kit';
import { PresentationToolbar } from '@/components/editor/static/presentation-toolbar';
import { BasePropertyBlockKit } from '@/components/editor/static/property-block-base-kit';
import { BaseTableKit } from '@/components/editor/static/table-base-kit';
import {
    BaseStaticToggle,
    BaseStaticToggleVisibility,
    StaticToggleProvider,
} from '@/components/editor/static/toggle-base-kit';
import { useBlockReference } from '@/components/editor/use-block-reference';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { WorkspaceSummary } from '@/components/workspace/types';

const NestedContext = createContext(false);
export const PdfExportContext = createContext(false);

function EmbeddedBlock(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const parentImageContext = useContext(StaticImageContext);
    const nested = useContext(NestedContext);
    const pdfExport = useContext(PdfExportContext);
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const design = blockReferenceDesign(props.element.referenceDesign);
    const { result, failed } = useBlockReference(url, !nested);
    const value = useMemo(() => {
        const blocks = result ? [result.block] : [];
        return pdfExport ? pdfExportValue(blocks) : blocks;
    }, [result, pdfExport]);
    if (result && pdfExport && !value.length) return null;
    return (
        <SlateElement {...props}>
            {nested ? (
                <p>{tEditor('nestedEmbed')}</p>
            ) : failed || !url ? (
                <p role="alert" className="text-sm text-muted-foreground">
                    {tEditor('couldNotLoadTheEmbeddedBlock')}
                </p>
            ) : result ? (
                <BlockReferenceDisplay
                    design={design}
                    url={url}
                    title={result.title}
                    hasMarker={Boolean(readBlockMarker(props.element))}
                >
                    {design !== 'link' && (
                        <NestedContext.Provider value>
                            <StaticImageContext.Provider
                                value={{
                                    workspace: { slug: result.workspace },
                                    article: { id: result.article },
                                    original: parentImageContext?.original,
                                }}
                            >
                                <PropertyBlockDataContext.Provider value={null}>
                                    <StaticAnnotationsContext.Provider value={[]}>
                                        <StaticContent value={value} />
                                    </StaticAnnotationsContext.Provider>
                                </PropertyBlockDataContext.Provider>
                            </StaticImageContext.Provider>
                        </NestedContext.Provider>
                    )}
                </BlockReferenceDisplay>
            ) : (
                <p role="status" data-print-loading>
                    {tEditor('loadingBlock')}
                </p>
            )}
            {props.children}
        </SlateElement>
    );
}

const BaseBlockReferenceKit = [
    createSlatePlugin({ key: 'block_embed', node: { isElement: true, isVoid: true } }).withComponent(EmbeddedBlock),
];

export function StaticContent({ value, twoColumns = false }: { value: Value; twoColumns?: boolean }) {
    const annotations = useContext(StaticAnnotationsContext);
    const hasMargins = annotations.length > 0 || value.some((node) => readBlockMarker(node) !== null);
    const editor = useMemo(
        () =>
            createStaticEditor({
                plugins: [
                    BaseAnnotations,
                    BaseBlockMarker,
                    ...BaseBasicBlocksKit,
                    ...BaseBasicMarksKit,
                    BaseFontColorPlugin,
                    ...BaseListKit,
                    ...BaseLinkKit,
                    ...BaseBibleKit,
                    ...BaseChartBlockKit,
                    ...BasePropertyBlockKit,
                    ...BaseMusicKit,
                    ...BaseMermaidKit,
                    ...BaseOutlineKit,
                    ...BaseInteractiveKit,
                    ...BaseImageKit,
                    ...BaseTableKit,
                    ...BaseExcalidrawKit,
                    ...BaseFileBlockKit,
                    ...BaseAudioBlockKit,
                    ...BaseFootnoteKit,
                    ...BaseOtherKit,
                    BaseStaticToggle,
                    ...BaseBlockReferenceKit,
                    ...BaseChildPagesKit,
                    createSlatePlugin({ key: 'project_block', node: { isElement: true, isVoid: true } }).withComponent(
                        PrivateProject,
                    ),
                    BaseStaticToggleVisibility,
                ],
                value,
            }),
        [value],
    );
    return (
        <StaticMarginsContext.Provider value={hasMargins}>
            <StaticToggleProvider value={value}>
                <EditorStatic
                    editor={editor}
                    className={twoColumns ? 'presentation-columns overflow-visible' : 'overflow-visible'}
                />
            </StaticToggleProvider>
        </StaticMarginsContext.Provider>
    );
}

export function Presentation({
    value,
    fontFamily,
    title,
    workspace,
    article,
    annotations,
    onClose,
}: {
    value: Value;
    fontFamily: DocumentFont;
    title: string;
    workspace: WorkspaceSummary;
    article: { id: number };
    annotations: Annotation[];
    onClose: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [textScale, setTextScale] = useState(100);
    const [twoColumns, setTwoColumns] = useState(false);
    const [fullWidth, setFullWidth] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [fullscreenPending, setFullscreenPending] = useState(false);
    const [fullscreenError, setFullscreenError] = useState('');
    const scrollRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLElement>(null);
    const ownsFullscreen = useRef(false);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        function syncFullscreen() {
            setFullscreen(Boolean(document.fullscreenElement));
            if (!document.fullscreenElement) ownsFullscreen.current = false;
        }
        document.addEventListener('fullscreenchange', syncFullscreen);
        syncFullscreen();
        return () => {
            mounted.current = false;
            document.removeEventListener('fullscreenchange', syncFullscreen);
            if (ownsFullscreen.current && document.fullscreenElement === document.documentElement) {
                void document.exitFullscreen().catch(() => {});
            }
        };
    }, []);
    async function toggleFullscreen() {
        setFullscreenError('');
        setFullscreenPending(true);
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                ownsFullscreen.current = false;
            } else {
                await document.documentElement.requestFullscreen();
                ownsFullscreen.current = true;
                if (!mounted.current && document.fullscreenElement === document.documentElement) {
                    await document.exitFullscreen();
                    ownsFullscreen.current = false;
                }
            }
        } catch {
            if (mounted.current) setFullscreenError(tEditor('couldNotChangeFullScreenMode'));
        } finally {
            if (mounted.current) setFullscreenPending(false);
        }
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                showCloseButton={false}
                ref={scrollRef}
                className="fixed inset-0 top-0 left-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none bg-background p-0 text-foreground sm:max-w-none"
            >
                <DialogDescription className="sr-only">{tEditor('readOnlyDocumentViewPressEscape')}</DialogDescription>
                <PresentationToolbar
                    scrollRef={scrollRef}
                    contentRef={contentRef}
                    textScale={textScale}
                    setTextScale={setTextScale}
                    fullWidth={fullWidth}
                    setFullWidth={setFullWidth}
                    twoColumns={twoColumns}
                    setTwoColumns={setTwoColumns}
                    fullscreen={fullscreen}
                    fullscreenPending={fullscreenPending}
                    toggleFullscreen={() => void toggleFullscreen()}
                />
                {fullscreenError && (
                    <p role="alert" className="px-4 pt-2 text-sm text-destructive">
                        {fullscreenError}
                    </p>
                )}
                <style>{`
                    .presentation-columns { columns: 20rem 2; column-gap: 2.5rem; }
                    .presentation-columns :is(h1,h2,h3,h4,h5,h6,[data-song-heading]) { break-after: avoid-column; }
                    /* Scroll containers cannot flow across columns. Keep scrolling local to long song lines. */
                    .presentation-columns :is([data-music-toolbar],[data-song]) { overflow: visible; }
                    .presentation-columns [data-song-section]:not(:only-of-type) { break-inside: avoid-column; }
                    .presentation-columns [data-song-line] { break-inside: avoid-column; max-width: 100%; overflow-x: auto; }
                    .presentation-content { font-size: calc(1rem * var(--presentation-scale)); }
                    .presentation-content .text-xs { font-size: calc(.75rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-sm { font-size: calc(.875rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-base { font-size: calc(1rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-lg { font-size: calc(1.125rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-xl { font-size: calc(1.25rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-2xl { font-size: calc(1.5rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-3xl { font-size: calc(1.875rem * var(--presentation-scale)); line-height: normal; }
                    .presentation-content .text-4xl { font-size: calc(2.25rem * var(--presentation-scale)); line-height: normal; }
                `}</style>
                <main
                    ref={contentRef}
                    className={`presentation-content mx-auto w-full px-6 py-16 sm:px-10 ${fullWidth ? '' : twoColumns ? 'max-w-7xl' : annotations.length ? 'max-w-5xl' : 'max-w-3xl'} ${documentFontClasses[fontFamily]}`}
                    style={{ '--presentation-scale': textScale / 100 } as CSSProperties}
                >
                    <DialogTitle className="mb-6 text-3xl font-semibold">{title || tEditor('unnamed')}</DialogTitle>
                    <StaticImageContext.Provider value={{ workspace, article }}>
                        <StaticAnnotationsContext.Provider value={annotations}>
                            <StaticContent value={value} twoColumns={twoColumns} />
                        </StaticAnnotationsContext.Provider>
                    </StaticImageContext.Provider>
                </main>
            </DialogContent>
        </Dialog>
    );
}

function PrivateProject(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <SlateElement {...props} className="my-3 text-sm text-muted-foreground">
            {tEditor('privateProject')}
            {props.children}
        </SlateElement>
    );
}
