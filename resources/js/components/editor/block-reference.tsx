import { FontColorPlugin } from '@platejs/basic-styles/react';
import { Pencil } from 'lucide-react';
import type { TElement, Value } from 'platejs';
import {
    createPlatePlugin,
    Plate,
    PlateElement,
    type PlateElementProps,
    usePlateEditor,
    useReadOnly,
} from 'platejs/react';
import { createContext, type FormEvent, useEffect, useId, useState } from 'react';
import { articleReferenceBlockUrl } from '@/components/editor/article-reference-routes';
import { parseBlockLink } from '@/components/editor/block-link';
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
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { MermaidKit } from '@/components/editor/plugins/mermaid-kit';
import { MusicKit } from '@/components/editor/plugins/music-kit';
import { ToggleKit } from '@/components/editor/plugins/toggle-kit';
import { YoutubeKit } from '@/components/editor/plugins/youtube-kit';
import { useArticleLinkNavigation } from '@/components/editor/use-article-link-navigation';
import { Button } from '@/components/ui/button';
import { Editor } from '@/components/ui/editor';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

export const BlockReferenceContext = createContext<{
    workspace: { slug: string };
    article: { id: number };
    saveNow: (value: Value) => Promise<boolean>;
} | null>(null);

function NestedReference(props: PlateElementProps) {
    return (
        <PlateElement {...props}>
            <span contentEditable={false}>Verschachtelte Einbindung</span>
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
    const navigateToArticle = useArticleLinkNavigation();
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const readOnly = useReadOnly();
    const inputId = useId();
    const [editing, setEditing] = useState(!url);
    const [input, setInput] = useState(url);
    const [inputError, setInputError] = useState('');
    const [openInModal, setOpenInModal] = useState(false);
    const reference = parseBlockLink(url);
    const [result, setResult] = useState<{ block: TElement; title: string; workspace: string; article: number } | null>(
        null,
    );
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const reference = parseBlockLink(url);
        if (!reference) {
            setResult(null);
            if (!url) {
                setFailed(false);
                return;
            }
            setFailed(true);
            return;
        }
        const controller = new AbortController();
        setFailed(false);
        setResult(null);
        fetch(articleReferenceBlockUrl(reference), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then(setResult)
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [url]);

    function saveReference(asLink: boolean) {
        const nextUrl = input.trim();
        if (!parseBlockLink(nextUrl)) {
            setInputError('Bitte gib einen gültigen Blocklink dieser Anwendung ein.');
            return;
        }
        const path = props.editor.api.findPath(props.element);
        if (!path) return;
        if (asLink) {
            props.editor.tf.withoutNormalizing(() => {
                props.editor.tf.removeNodes({ at: path });
                props.editor.tf.insertNodes(
                    {
                        type: 'p',
                        children: [
                            {
                                type: 'a',
                                url: nextUrl,
                                openInModal,
                                children: [{ text: result?.title && nextUrl === url ? result.title : 'Blockverweis' }],
                            },
                        ],
                    },
                    { at: path, select: true },
                );
            });
            props.editor.tf.focus();
            return;
        }
        props.editor.tf.setNodes({ url: nextUrl }, { at: path });
        setInputError('');
        setEditing(false);
    }
    return (
        <PlateElement {...props}>
            <div
                contentEditable={false}
                className="my-3 rounded-lg border border-neutral-300 bg-muted/30 p-4 dark:border-neutral-700"
            >
                {!readOnly && editing ? (
                    <form
                        className="grid gap-3"
                        onSubmit={(event: FormEvent<HTMLFormElement>) => {
                            event.preventDefault();
                            saveReference(false);
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                    >
                        <label className="text-sm font-medium" htmlFor={inputId}>
                            Blocklink
                        </label>
                        <Input
                            id={inputId}
                            value={input}
                            onChange={(event) => {
                                setInput(event.target.value);
                                setInputError('');
                            }}
                            placeholder="Link zu einem Block einfügen …"
                            aria-invalid={!!inputError}
                        />
                        {inputError && (
                            <p role="alert" className="text-sm text-destructive">
                                {inputError}
                            </p>
                        )}
                        <label htmlFor={`${inputId}-modal`} className="flex items-center gap-2 text-sm">
                            <Switch id={`${inputId}-modal`} checked={openInModal} onCheckedChange={setOpenInModal} />
                            Link im Modal öffnen
                        </label>
                        <div className="flex gap-2">
                            <Button size="sm" type="submit">
                                Block einbinden
                            </Button>
                            <Button size="sm" type="button" variant="outline" onClick={() => saveReference(true)}>
                                Als Link einfügen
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
                                    Abbrechen
                                </Button>
                            )}
                        </div>
                    </form>
                ) : !url ? (
                    <p className="text-sm text-muted-foreground">
                        Für diese Blockreferenz wurde noch kein Link angegeben.
                    </p>
                ) : failed ? (
                    <p className="text-sm text-muted-foreground">
                        Der Block ist nicht verfügbar oder du hast keinen Zugriff.
                    </p>
                ) : result && reference ? (
                    <>
                        <BlockContent
                            key={url}
                            block={result.block}
                            workspace={{ slug: result.workspace }}
                            article={{ id: result.article }}
                        />
                        <div className="flex justify-between align-center">
                            <a
                                className="mt-2 inline-block text-xs text-primary underline"
                                href={url}
                                onClick={(event) => {
                                    if (
                                        event.button !== 0 ||
                                        event.metaKey ||
                                        event.ctrlKey ||
                                        event.shiftKey ||
                                        event.altKey
                                    )
                                        return;
                                    event.preventDefault();
                                    void navigateToArticle(url, reference.block);
                                }}
                            >
                                Original öffnen: {result.title}
                            </a>
                            {!readOnly && !editing && (
                                <Button
                                    aria-label="Blocklink ändern"
                                    title="Blocklink ändern"
                                    className="mt-3 ml-auto flex"
                                    size="icon-sm"
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setInput(url);
                                        setEditing(true);
                                    }}
                                >
                                    <Pencil aria-hidden="true" />
                                </Button>
                            )}
                        </div>
                    </>
                ) : (
                    <p className="text-sm text-muted-foreground">Block wird geladen …</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const BlockReferenceKit = [
    createPlatePlugin({ key: 'block_embed', node: { isElement: true, isVoid: true } }).withComponent(BlockEmbed),
];
