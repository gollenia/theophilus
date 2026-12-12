import { BaseFontColorPlugin } from '@platejs/basic-styles';
import { ChevronsLeftRight, Maximize, Minimize, Minus, Plus, X } from 'lucide-react';
import { createSlatePlugin, type TElement, type Value } from 'platejs';
import { createStaticEditor, SlateElement, type SlateElementProps } from 'platejs/static';
import { type CSSProperties, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import { articleReferenceBlockUrl } from '@/components/editor/article-reference-routes';
import { parseBlockLink } from '@/components/editor/block-link';
import { BaseChildPagesKit } from '@/components/editor/child-pages';
import { pdfExportValue } from '@/components/editor/pdf-export-value';
import { PropertyBlockDataContext } from '@/components/editor/property-block';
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
import { BaseLinkKit } from '@/components/editor/static/link-base-kit';
import { BaseListKit } from '@/components/editor/static/list-base-kit';
import { BaseMermaidKit } from '@/components/editor/static/mermaid-base-kit';
import { BaseMusicKit } from '@/components/editor/static/music-base-kit';
import { BaseOtherKit } from '@/components/editor/static/other-base-kit';
import { BasePropertyBlockKit } from '@/components/editor/static/property-block-base-kit';
import { BaseTableKit } from '@/components/editor/static/table-base-kit';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { WorkspaceSummary } from '@/components/workspace/types';

const NestedContext = createContext(false);
export const PdfExportContext = createContext(false);

function EmbeddedBlock(props: SlateElementProps) {
    const parentImageContext = useContext(StaticImageContext);
    const nested = useContext(NestedContext);
    const pdfExport = useContext(PdfExportContext);
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const [result, setResult] = useState<{ block: TElement; title: string; workspace: string; article: number } | null>(
        null,
    );
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        if (nested) return;
        const reference = parseBlockLink(url);
        if (!reference) {
            setFailed(true);
            return;
        }
        const controller = new AbortController();
        fetch(articleReferenceBlockUrl(reference), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data) => setResult(data))
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [url, nested]);
    const value = useMemo(() => {
        const blocks = result ? [result.block] : [];
        return pdfExport ? pdfExportValue(blocks) : blocks;
    }, [result, pdfExport]);
    if (result && pdfExport && !value.length) return null;
    return (
        <SlateElement {...props} className="my-3 rounded-lg border p-4">
            {nested ? (
                <p>Verschachtelte Einbindung</p>
            ) : failed ? (
                <p role="alert">Eingebundener Block konnte nicht geladen werden.</p>
            ) : result ? (
                <>
                    <p className="mb-2 text-sm text-muted-foreground">{result.title}</p>
                    <NestedContext.Provider value>
                        <StaticImageContext.Provider
                            value={{
                                workspace: { slug: result.workspace },
                                article: { id: result.article },
                                original: parentImageContext?.original,
                            }}
                        >
                            <PropertyBlockDataContext.Provider value={null}>
                                <StaticContent value={value} />
                            </PropertyBlockDataContext.Provider>
                        </StaticImageContext.Provider>
                    </NestedContext.Provider>
                </>
            ) : (
                <p role="status" data-print-loading>
                    Eingebundener Block wird geladen …
                </p>
            )}
            {props.children}
        </SlateElement>
    );
}

const BaseBlockReferenceKit = [
    createSlatePlugin({ key: 'block_embed', node: { isElement: true, isVoid: true } }).withComponent(EmbeddedBlock),
];

export function StaticContent({ value }: { value: Value }) {
    const editor = useMemo(
        () =>
            createStaticEditor({
                plugins: [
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
                    ...BaseImageKit,
                    ...BaseTableKit,
                    ...BaseExcalidrawKit,
                    ...BaseFileBlockKit,
                    ...BaseAudioBlockKit,
                    ...BaseFootnoteKit,
                    ...BaseOtherKit,
                    ...BaseBlockReferenceKit,
                    ...BaseChildPagesKit,
                ],
                value,
            }),
        [value],
    );
    return <EditorStatic editor={editor} />;
}

export function Presentation({
    value,
    fontFamily,
    title,
    workspace,
    article,
    onClose,
}: {
    value: Value;
    fontFamily: DocumentFont;
    title: string;
    workspace: WorkspaceSummary;
    article: { id: number };
    onClose: () => void;
}) {
    const [textScale, setTextScale] = useState(100);
    const [fullWidth, setFullWidth] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [fullscreenPending, setFullscreenPending] = useState(false);
    const [fullscreenError, setFullscreenError] = useState('');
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
            if (mounted.current) setFullscreenError('Der Vollbildmodus konnte nicht geändert werden.');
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
                className="fixed inset-0 top-0 left-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none bg-background p-0 text-foreground sm:max-w-none"
            >
                <DialogDescription className="sr-only">
                    Schreibgeschützte Dokumentansicht. Mit Escape schließen.
                </DialogDescription>
                <header className="sticky top-0 z-10 flex items-center justify-end gap-2 border-b bg-background px-4 py-2">
                    <fieldset aria-label="Textgröße" className="flex items-center gap-1">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Text verkleinern"
                            disabled={textScale <= 70}
                            onClick={() => setTextScale((value) => Math.max(70, value - 10))}
                        >
                            <Minus />
                        </Button>
                        <span className="min-w-12 text-center text-xs tabular-nums" aria-live="polite">
                            {textScale} %
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Text vergrößern"
                            disabled={textScale >= 200}
                            onClick={() => setTextScale((value) => Math.min(200, value + 10))}
                        >
                            <Plus />
                        </Button>
                    </fieldset>
                    <Button
                        type="button"
                        variant={fullWidth ? 'secondary' : 'ghost'}
                        size="icon-sm"
                        aria-label="Ganze Breite"
                        aria-pressed={fullWidth}
                        title="Ganze Breite"
                        onClick={() => setFullWidth((value) => !value)}
                    >
                        <ChevronsLeftRight aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        variant={fullscreen ? 'secondary' : 'ghost'}
                        size="icon-sm"
                        aria-label={fullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                        title={fullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                        aria-pressed={fullscreen}
                        disabled={fullscreenPending}
                        onClick={() => void toggleFullscreen()}
                    >
                        {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
                    </Button>
                    <DialogClose
                        render={
                            <Button type="button" variant="ghost" size="icon-sm" aria-label="Vortragsmodus schließen" />
                        }
                    >
                        <X aria-hidden="true" />
                    </DialogClose>
                </header>
                {fullscreenError && (
                    <p role="alert" className="px-4 pt-2 text-sm text-destructive">
                        {fullscreenError}
                    </p>
                )}
                <style>{`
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
                    className={`presentation-content mx-auto w-full px-6 py-16 sm:px-10 ${fullWidth ? '' : 'max-w-3xl'} ${documentFontClasses[fontFamily]}`}
                    style={{ '--presentation-scale': textScale / 100 } as CSSProperties}
                >
                    <DialogTitle className="mb-6 text-3xl font-semibold">{title || 'Unbenannt'}</DialogTitle>
                    <StaticImageContext.Provider value={{ workspace, article }}>
                        <StaticContent value={value} />
                    </StaticImageContext.Provider>
                </main>
            </DialogContent>
        </Dialog>
    );
}
