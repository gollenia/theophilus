import { FontColorPlugin } from '@platejs/basic-styles/react';
import { TablePlugin } from '@platejs/table/react';
import {
    ALargeSmall,
    Bold,
    Ellipsis,
    Highlighter,
    Italic,
    Link,
    type LucideIcon,
    MessageSquarePlus,
    Redo2,
    Strikethrough,
    Underline,
    Undo2,
} from 'lucide-react';
import { KEYS } from 'platejs';
import { useEditorRef, useEditorSelector, useEventEditorValue, usePluginOption } from 'platejs/react';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { type BlockCommand, blockMenu } from './block-menu';
import { mobileBlockMenus } from './insert-block-with-menu';
import { MobileBlockSheet, type SheetMode } from './mobile-block-sheet';
import { BlockCommentContext } from './plugins/dnd-kit';
import { SlashActions } from './slash-actions-context';
import { useKeyboardEdge } from './use-keyboard-edge';

const quickBlocks = [
    KEYS.h1,
    KEYS.h2,
    KEYS.h3,
    KEYS.ul,
    KEYS.ol,
    KEYS.listTodo,
    KEYS.blockquote,
    'image',
    'code-block',
    'bibelstelle',
];

function Tool({
    label,
    icon: Icon,
    run,
    pressed,
}: {
    label: string;
    icon: LucideIcon;
    run: () => void;
    pressed?: boolean;
}) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            title={label}
            aria-label={label}
            aria-pressed={pressed}
            className="h-[44px] grow basis-(--tool-width) snap-start rounded-none border-0 border-neutral-300 bg-neutral-100 transition-colors not-last:border-r last:sticky! last:right-0 last:z-20 last:shadow-[-1px_0_var(--color-neutral-300)] aria-pressed:bg-neutral-300 dark:border-neutral-700 dark:bg-neutral-800 dark:last:shadow-[-1px_0_var(--color-neutral-700)] dark:aria-pressed:bg-neutral-600 [&_svg]:size-5"
            onPointerDown={(event) => event.preventDefault()}
            onClick={run}
        >
            <Icon />
        </Button>
    );
}

function KeyboardBar({ children }: { children: React.ReactNode }) {
    const { t: tEditor } = useTranslation('editor');

    const ref = useKeyboardEdge();
    useLayoutEffect(() => {
        const bar = ref.current;
        if (!bar) return;
        // Fit whole touch targets between the screen edges, including the pinned menu.
        const observer = new ResizeObserver(([entry]) => {
            const slots = Math.max(1, Math.floor(entry.contentRect.width / 44));
            bar.style.setProperty('--tool-width', `${100 / slots}%`);
        });
        observer.observe(bar);
        return () => observer.disconnect();
    }, [ref]);
    return (
        <div
            ref={ref}
            role="toolbar"
            aria-label={tEditor('editorTools')}
            className="fixed inset-x-0 bottom-0 z-40 bg-neutral-100 pb-(--editor-safe-bottom) dark:bg-neutral-800"
        >
            {children}
        </div>
    );
}

export function MobileEditorToolbar() {
    const { t: tEditor } = useTranslation('editor');
    const formats = [
        { label: tEditor('bold'), key: KEYS.bold, icon: Bold },
        { label: tEditor('italic'), key: KEYS.italic, icon: Italic },
        { label: tEditor('underline'), key: KEYS.underline, icon: Underline },
        { label: tEditor('strikethrough'), key: KEYS.strikethrough, icon: Strikethrough },
    ];

    const editor = useEditorRef();
    const focused = useEventEditorValue('focus') === editor.id;
    const linkMode = usePluginOption({ key: KEYS.link }, 'mode');
    const selected = useEditorSelector((e) => e.api.isExpanded(), []);
    const multipleCells = useEditorSelector(
        (e) => (e.getApi(TablePlugin).table.getSelectedCellIds()?.length ?? 0) > 1,
        [],
    );
    const marks = useEditorSelector((e) => e.api.marks(), []);
    const actions = useContext(SlashActions);
    const comments = useContext(BlockCommentContext);
    const [sheet, setSheet] = useState<SheetMode | null>(null);
    const saved = useRef<ReturnType<typeof editor.api.rangeRef> | null>(null);
    const show = useCallback(
        (mode: SheetMode) => {
            if (!editor.selection) return;
            saved.current?.unref();
            saved.current = editor.api.rangeRef(editor.selection);
            setSheet(mode);
        },
        [editor],
    );

    useEffect(() => {
        mobileBlockMenus.set(editor, () => show('blocks'));
        return () => {
            mobileBlockMenus.delete(editor);
            saved.current?.unref();
            saved.current = null;
        };
    }, [editor, show]);

    function restore() {
        const range = saved.current?.unref();
        saved.current = null;
        flushSync(() => setSheet(null));
        if (!range) return false;
        editor.tf.select(range);
        editor.tf.focus();
        return true;
    }

    if (!sheet && (!focused || linkMode || multipleCells)) return null;
    const groups = blockMenu(editor, actions, tEditor);
    function choose(command: BlockCommand) {
        if (sheet && !restore()) return;
        command.run();
    }
    function paint(color: string | null) {
        if (!restore()) return;
        if (sheet !== 'color' && sheet !== 'markerColor') return;
        if (!color) editor.tf.removeMark(sheet);
        else if (sheet === 'color') editor.getTransforms(FontColorPlugin).color.addMark(`var(--editor-text-${color})`);
        else editor.tf.addMarks({ markerColor: color });
    }
    if (sheet) return <MobileBlockSheet mode={sheet} groups={groups} choose={choose} cancel={restore} paint={paint} />;
    const commands = groups.flatMap((group) => group.items);
    return createPortal(
        <KeyboardBar>
            <ButtonGroup
                key={selected ? 'format' : 'insert'}
                aria-label={selected ? tEditor('formatText') : tEditor('insertBlocks')}
                className="w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [--radius:0px] [scrollbar-width:none]"
            >
                {selected ? (
                    <>
                        {formats.map(({ label, key, icon }) => (
                            <Tool
                                key={key}
                                label={label}
                                icon={icon}
                                pressed={!!marks?.[key]}
                                run={() => editor.tf.toggleMark(key)}
                            />
                        ))}
                        <Tool label={tEditor('textColor')} icon={ALargeSmall} run={() => show('color')} />
                        <Tool label={tEditor('backgroundColor')} icon={Highlighter} run={() => show('markerColor')} />
                        <Tool label={tEditor('link')} icon={Link} run={actions.openLink} />
                        <Tool
                            label={tEditor('addComment')}
                            icon={MessageSquarePlus}
                            run={() => {
                                const index = editor.selection?.anchor.path[0];
                                const id = index === undefined ? null : editor.children[index]?.id;
                                if (typeof id === 'string') comments.addAnnotation(id);
                            }}
                        />
                    </>
                ) : (
                    quickBlocks.map((value) => {
                        const command = commands.find((item) => item.value === value);
                        return (
                            command && (
                                <Tool
                                    key={value}
                                    label={command.label}
                                    icon={command.icon}
                                    run={() => choose(command)}
                                />
                            )
                        );
                    })
                )}
                <Tool label={tEditor('undo')} icon={Undo2} run={() => editor.tf.undo()} />
                <Tool label={tEditor('redo')} icon={Redo2} run={() => editor.tf.redo()} />
                <Tool label={tEditor('allBlocks')} icon={Ellipsis} run={() => show('blocks')} />
            </ButtonGroup>
        </KeyboardBar>,
        document.body,
    );
}
