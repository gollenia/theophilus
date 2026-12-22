import { triggerFloatingLink } from '@platejs/link/react';
import { Bold, Ellipsis, Italic, List, ListChecks, Mic, Strikethrough } from 'lucide-react';
import { KEYS, type Value } from 'platejs';
import { createPlatePlugin, Plate, PlateElement, type PlateElementProps, usePlateEditor } from 'platejs/react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AudioPlayer } from '@/components/editor/audio-player';
import { useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { type AudioSource, AudioSourceDialog } from '@/components/editor/audio-source-dialog';
import { blockMenu } from '@/components/editor/block-menu';
import { MobileBlockSheet } from '@/components/editor/mobile-block-sheet';
import { BasicNodesKit } from '@/components/editor/plugins/basic-nodes-kit';
import { LinkKit } from '@/components/editor/plugins/link-kit';
import { ListKit } from '@/components/editor/plugins/list-kit';
import { SlashKit } from '@/components/editor/plugins/slash-kit';
import { SlashActions } from '@/components/editor/slash-actions-context';
import { Button } from '@/components/ui/button';
import { Editor, EditorContainer } from '@/components/ui/editor';
import { show } from '@/routes/ideas/audio';

const IdeaId = createContext('');
function AudioBlock(props: PlateElementProps) {
    const idea = useContext(IdeaId);
    const id = Number(props.element.file_id);
    return (
        <PlateElement {...props}>
            <div contentEditable={false} className="my-3">
                <AudioPlayer fileId={id} name={String(props.element.name)} url={show.url({ idea, audio: id })} />
            </div>
            {props.children}
        </PlateElement>
    );
}

const audioPlugin = createPlatePlugin({ key: 'idea_audio', node: { isElement: true, isVoid: true } }).withComponent(
    AudioBlock,
);
const plugins = [...BasicNodesKit, ...ListKit, ...LinkKit, ...SlashKit, audioPlugin];

export function IdeaEditor({
    id,
    title,
    content,
    onChange,
    focus,
}: {
    id: string;
    title: string;
    content: Value;
    onChange: (value: Value) => void;
    focus: boolean;
}) {
    const { t: tLib } = useTranslation('library');

    const { t: tEditor } = useTranslation('editor');

    const editor = usePlateEditor({ plugins, value: content });
    const [audio, setAudio] = useState(false);
    const [sheet, setSheet] = useState(false);
    const { pending, clearPending } = useAudioRecorder();
    const inserted = useRef<number | null>(null);
    const actions = {
        ...useContext(SlashActions),
        ideas: true,
        openAudio: () => setAudio(true),
        openLink: () => triggerFloatingLink(editor, { focused: true }),
    };
    const groups = blockMenu(editor, actions, tEditor);
    const commands = groups.flatMap((group) => group.items);
    const addAudio = useCallback(
        (source: AudioSource) => {
            setAudio(false);
            editor.tf.insertNodes(
                [
                    { type: 'idea_audio', ...source, children: [{ text: '' }] },
                    { type: 'p', children: [{ text: '' }] },
                ],
                { at: [editor.children.length], select: true },
            );
        },
        [editor],
    );
    useEffect(() => {
        if (
            !pending ||
            !('ideaId' in pending.target) ||
            pending.target.ideaId !== id ||
            inserted.current === pending.file.file_id
        )
            return;
        inserted.current = pending.file.file_id;
        addAudio(pending.file);
        clearPending();
    }, [pending, id, clearPending, addAudio]);
    const buttons = [
        { icon: Bold, label: tEditor('bold'), run: () => editor.tf.toggleMark(KEYS.bold) },
        { icon: Italic, label: tEditor('italic'), run: () => editor.tf.toggleMark(KEYS.italic) },
        { icon: Strikethrough, label: tEditor('strikethrough'), run: () => editor.tf.toggleMark(KEYS.strikethrough) },
        { icon: List, label: tEditor('bulletList'), run: () => commands.find((item) => item.value === KEYS.ul)?.run() },
        {
            icon: ListChecks,
            label: tEditor('checklist'),
            run: () => commands.find((item) => item.value === KEYS.listTodo)?.run(),
        },
        { icon: Mic, label: tLib('addAudio'), run: actions.openAudio },
        { icon: Ellipsis, label: tLib('moreBlocks'), run: () => setSheet(true) },
    ];
    return (
        <IdeaId.Provider value={id}>
            <SlashActions.Provider value={actions}>
                <Plate
                    editor={editor}
                    onValueChange={({ value }) => {
                        if (!editor.api.some({ at: [], match: { type: KEYS.slashInput } })) onChange(value);
                    }}
                >
                    <div className="sticky top-0 max-md:top-14 z-10 flex items-center border-b border-neutral-300 bg-background p-1 md:px-4 dark:border-neutral-700">
                        {buttons.map(({ icon: Icon, label, run }) => (
                            <Button
                                key={label}
                                variant="ghost"
                                size="icon-sm"
                                className="flex-1 max-md:h-11 rounded-none bg-neutral-100 md:flex-none md:rounded-md md:bg-transparent dark:bg-neutral-800 md:dark:bg-transparent"
                                title={label}
                                aria-label={label}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                    editor.tf.focus();
                                    run();
                                }}
                            >
                                <Icon />
                            </Button>
                        ))}
                    </div>
                    <EditorContainer className="mx-auto !h-auto max-w-3xl overflow-visible px-6 py-6 max-md:px-4 max-md:py-4 md:px-10">
                        <Editor
                            variant="none"
                            className="min-h-[55svh] outline-none"
                            autoFocus={focus}
                            placeholder={tLib('ideaHint')}
                            aria-label={tLib('editIdea')}
                            onPaste={(event) => {
                                event.preventDefault();
                                editor.tf.insertText(event.clipboardData.getData('text/plain'));
                            }}
                            onDrop={(event) => event.preventDefault()}
                        />
                    </EditorContainer>
                    {sheet && (
                        <MobileBlockSheet
                            mode="blocks"
                            groups={groups}
                            cancel={() => setSheet(false)}
                            paint={() => {}}
                            choose={(command) => {
                                setSheet(false);
                                requestAnimationFrame(() => {
                                    editor.tf.focus();
                                    command.run();
                                });
                            }}
                        />
                    )}
                    <AudioSourceDialog
                        open={audio}
                        onOpenChange={setAudio}
                        target={{ ideaId: id, title: title || tLib('newIdea') }}
                        onSelect={addAudio}
                    />
                </Plate>
            </SlashActions.Provider>
        </IdeaId.Provider>
    );
}
