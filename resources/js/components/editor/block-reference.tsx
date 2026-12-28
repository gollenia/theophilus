import { FontColorPlugin } from '@platejs/basic-styles/react';
import type { TElement } from 'platejs';
import {
    createPlatePlugin,
    Plate,
    PlateElement,
    type PlateElementProps,
    usePlateEditor,
    useReadOnly,
} from 'platejs/react';
import { createContext, type FormEvent, useContext, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseBlockLink } from '@/components/editor/block-link';
import { readBlockMarker } from '@/components/editor/block-marker';
import { blockReferenceDesign } from '@/components/editor/block-reference-design';
import { BlockReferenceDisplay } from '@/components/editor/block-reference-display';
import { AudioBlockKit } from '@/components/editor/plugins/audio-block-kit';
import { BasicNodesKit } from '@/components/editor/plugins/basic-nodes-kit';
import { BibleKit } from '@/components/editor/plugins/bible-kit';
import { CalloutKit } from '@/components/editor/plugins/callout-kit';
import { ChartBlockKit } from '@/components/editor/plugins/chart-block-kit';
import { CodeBlockKit } from '@/components/editor/plugins/code-block-kit';
import { ColumnKit } from '@/components/editor/plugins/column-kit';
import { ContentBlocksKit } from '@/components/editor/plugins/content-blocks-kit';
import { EquationKit } from '@/components/editor/plugins/equation-kit';
import { ExcalidrawKit } from '@/components/editor/plugins/excalidraw-kit';
import { FileBlockKit } from '@/components/editor/plugins/file-block-kit';
import { ImageContext, ImageKit } from '@/components/editor/plugins/image-kit';
import { InteractiveKit } from '@/components/editor/plugins/interactive-kit';
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { MermaidKit } from '@/components/editor/plugins/mermaid-kit';
import { MusicKit } from '@/components/editor/plugins/music-kit';
import { OutlineKit } from '@/components/editor/plugins/outline-kit';
import { ToggleKit } from '@/components/editor/plugins/toggle-kit';
import { YoutubeKit } from '@/components/editor/plugins/youtube-kit';
import { useBlockReference } from '@/components/editor/use-block-reference';
import { Button } from '@/components/ui/button';
import { Editor } from '@/components/ui/editor';
import { Input } from '@/components/ui/input';

export const BlockReferenceContext = createContext<{
    selectBlock: (element: TElement) => void;
} | null>(null);

function NestedReference(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <PlateElement {...props}>
            <span contentEditable={false}>{tEditor('nestedEmbed')}</span>
            {props.children}
        </PlateElement>
    );
}
const NestedKit = [
    createPlatePlugin({ key: 'block_embed', node: { isElement: true, isVoid: true } }).withComponent(NestedReference),
];

function BlockContent({
    block,
    workspace,
    article,
}: {
    block: TElement;
    workspace: { slug: string };
    article: { id: number };
}) {
    const editor = usePlateEditor({
        plugins: [
            ...BasicNodesKit,
            ...MusicKit,
            ...MermaidKit,
            ...OutlineKit,
            ...InteractiveKit,
            ...FileBlockKit,
            ...AudioBlockKit,
            ...ChartBlockKit,
            FontColorPlugin,
            ...ContentBlocksKit,
            ...CodeBlockKit,
            ...CalloutKit,
            ...ColumnKit,
            ...ImageKit,
            ...ListKit,
            ...ToggleKit,
            ...LinkKit,
            ...YoutubeKit,
            ...EquationKit,
            ...ExcalidrawKit,
            ...BibleKit,
            ...NestedKit,
        ],
        value: [block],
    });
    return (
        <ImageContext.Provider value={{ workspace, article, onSelectImage: () => {} }}>
            <Plate editor={editor} readOnly>
                <Editor variant="none" />
            </Plate>
        </ImageContext.Provider>
    );
}

function BlockEmbed(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(BlockReferenceContext);
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const readOnly = useReadOnly();
    const inputId = useId();
    const [editing, setEditing] = useState(!url);
    const [input, setInput] = useState(url);
    const [inputError, setInputError] = useState('');
    const { result, failed } = useBlockReference(url);
    const design = blockReferenceDesign(props.element.referenceDesign);

    function saveReference() {
        const nextUrl = input.trim();
        if (!parseBlockLink(nextUrl)) {
            setInputError(tEditor('invalidBlockLink'));
            return;
        }
        const path = props.editor.api.findPath(props.element);
        if (!path) return;
        props.editor.tf.setNodes({ url: nextUrl }, { at: path });
        const updated = props.editor.api.node<TElement>(path);
        if (updated) context?.selectBlock(updated[0]);
        setInputError('');
        setEditing(false);
    }
    return (
        <PlateElement {...props}>
            <div
                contentEditable={false}
                onMouseDownCapture={() => context?.selectBlock(props.element)}
                onFocusCapture={() => context?.selectBlock(props.element)}
            >
                {!readOnly && editing ? (
                    <form
                        className="my-3 grid gap-3 rounded-lg border border-neutral-300 p-4 dark:border-neutral-700"
                        onSubmit={(event: FormEvent<HTMLFormElement>) => {
                            event.preventDefault();
                            saveReference();
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        <label className="text-sm font-medium" htmlFor={inputId}>
                            {tEditor('blockLink')}
                        </label>
                        <Input
                            id={inputId}
                            value={input}
                            onChange={(event) => {
                                setInput(event.target.value);
                                setInputError('');
                            }}
                            placeholder={tEditor('pasteALinkToABlock')}
                            aria-invalid={!!inputError}
                        />
                        {inputError && (
                            <p role="alert" className="text-sm text-destructive">
                                {inputError}
                            </p>
                        )}
                        <div className="flex gap-2">
                            <Button size="sm" type="submit">
                                {tEditor('embedBlock')}
                            </Button>
                            {url && (
                                <Button
                                    size="sm"
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setInput(url);
                                        setInputError('');
                                        setEditing(false);
                                    }}
                                >
                                    {tEditor('cancel')}
                                </Button>
                            )}
                        </div>
                    </form>
                ) : !url ? (
                    <p className="text-sm text-muted-foreground">{tEditor('missingBlockLink')}</p>
                ) : failed ? (
                    <p className="text-sm text-muted-foreground">{tEditor('blockAccessDenied')}</p>
                ) : result ? (
                    <div className="group/block-reference relative">
                        <BlockReferenceDisplay
                            design={design}
                            url={url}
                            title={result.title}
                            hasMarker={Boolean(readBlockMarker(props.element))}
                        >
                            {design !== 'link' && (
                                <BlockContent
                                    key={url}
                                    block={result.block}
                                    workspace={{ slug: result.workspace }}
                                    article={{ id: result.article }}
                                />
                            )}
                        </BlockReferenceDisplay>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">{tEditor('loadingBlock')}</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const BlockReferenceKit = [
    createPlatePlugin({ key: 'block_embed', node: { isElement: true, isVoid: true } }).withComponent(BlockEmbed),
];
