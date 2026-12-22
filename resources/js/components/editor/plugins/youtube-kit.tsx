import { MediaEmbedPlugin } from '@platejs/media/react';
import i18n from 'i18next';
import { Copy, CornerDownLeft, ExternalLink, Pencil } from 'lucide-react';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { youtubeVideoId } from '@/components/editor/youtube-url';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';

function YoutubeEmbed(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const inputId = useId();
    const [url, setUrl] = useState(String(props.element.url ?? ''));
    const [editing, setEditing] = useState(!youtubeVideoId(props.element.url));
    const [error, setError] = useState('');
    const [copyError, setCopyError] = useState('');
    const videoId = youtubeVideoId(props.element.url);

    async function copyLink(id: string) {
        setCopyError('');
        try {
            await navigator.clipboard.writeText(`https://www.youtube.com/watch?v=${id}`);
        } catch {
            setCopyError(i18n.t('editor:clipboardFailed'));
        }
    }

    function save(event: React.FormEvent) {
        event.preventDefault();
        const id = youtubeVideoId(url);
        if (!id) {
            setError(tEditor('enterAValidYoutubeVideoLink'));
            return;
        }
        const path = props.editor.api.findPath(props.element);
        if (!path) return;
        props.editor.tf.setNodes({ url: `https://www.youtube.com/watch?v=${id}` }, { at: path });
        setError('');
        setEditing(false);
    }

    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false} className="space-y-2">
                {videoId && (
                    <BlockEditToolbar
                        actionLabel="YouTube-Block-Aktionen"
                        actions={
                            <>
                                {!readOnly && !editing && (
                                    <Button
                                        type="button"
                                        size="icon-sm"
                                        variant="ghost"
                                        className="size-7"
                                        aria-label={tEditor('editYoutubeLink')}
                                        title={tEditor('edit')}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            setUrl(String(props.element.url ?? ''));
                                            setError('');
                                            setEditing(true);
                                        }}
                                    >
                                        <Pencil />
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    className="size-7"
                                    aria-label={tEditor('copyYoutubeLink')}
                                    title={tEditor('copyLink')}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        void copyLink(videoId);
                                    }}
                                >
                                    <Copy />
                                </Button>
                                <Button
                                    render={
                                        <a
                                            href={`https://www.youtube.com/watch?v=${videoId}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        />
                                    }
                                    nativeButton={false}
                                    size="icon-sm"
                                    variant="ghost"
                                    className="size-7"
                                    aria-label={tEditor('openInYoutube')}
                                    title={tEditor('openInYoutube')}
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <ExternalLink />
                                </Button>
                            </>
                        }
                    >
                        <iframe
                            className="aspect-video w-full rounded-md"
                            src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                            title={tEditor('youtubeVideo')}
                            loading="lazy"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            referrerPolicy="strict-origin-when-cross-origin"
                        />
                    </BlockEditToolbar>
                )}
                {copyError && (
                    <p role="alert" className="text-sm text-destructive">
                        {copyError}
                    </p>
                )}
                {!readOnly && editing && (
                    <form
                        onSubmit={save}
                        onClick={(event) => event.stopPropagation()}
                        onMouseDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                        className="space-y-2 rounded-md border p-3"
                    >
                        <Field className="gap-2">
                            <FieldLabel htmlFor={inputId}>{tEditor('youtubeLink')}</FieldLabel>
                            <ButtonGroup className="w-full">
                                <InputGroup className="h-9">
                                    <InputGroupInput
                                        id={inputId}
                                        type="url"
                                        value={url}
                                        placeholder="https://www.youtube.com/watch?v=…"
                                        onChange={(event) => setUrl(event.target.value)}
                                        aria-invalid={!!error}
                                    />
                                </InputGroup>
                                <Button
                                    type="submit"
                                    size="icon"
                                    aria-label={tEditor('embedVideo')}
                                    title={tEditor('embedVideo')}
                                >
                                    <CornerDownLeft />
                                </Button>
                            </ButtonGroup>
                        </Field>
                        {error && (
                            <p role="alert" className="text-sm text-destructive">
                                {error}
                            </p>
                        )}
                        {videoId && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setUrl(String(props.element.url ?? ''));
                                    setError('');
                                    setEditing(false);
                                }}
                            >
                                {tEditor('cancel')}
                            </Button>
                        )}
                    </form>
                )}
                {readOnly && !videoId && (
                    <p className="text-sm text-muted-foreground">{tEditor('noValidYoutubeVideoAvailable')}</p>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

export const YoutubeKit = [MediaEmbedPlugin.withComponent(YoutubeEmbed)];
