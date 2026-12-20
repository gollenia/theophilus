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
    Plus,
    Redo2,
    Strikethrough,
    Underline,
    Undo2,
} from 'lucide-react';
import { KEYS } from 'platejs';
import { useEditorRef, useEditorSelector, useEventEditorValue, usePluginOption } from 'platejs/react';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { type BlockCommand, blockMenu } from './block-menu';
import { mobileBlockMenus } from './insert-block-with-menu';
import { MobileBlockSheet, type SheetMode } from './mobile-block-sheet';
import { BlockCommentContext } from './plugins/dnd-kit';
import { SlashActions } from './slash-actions-context';
import { useKeyboardEdge } from './use-keyboard-edge';

const quickBlocks = [KEYS.h1, KEYS.h2, KEYS.h3, KEYS.ul, KEYS.ol, KEYS.listTodo, KEYS.blockquote, 'image'];
const formats = [
    { label: 'Fett', key: KEYS.bold, icon: Bold },
    { label: 'Kursiv', key: KEYS.italic, icon: Italic },
    { label: 'Unterstrichen', key: KEYS.underline, icon: Underline },
    { label: 'Durchgestrichen', key: KEYS.strikethrough, icon: Strikethrough },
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
            className="size-11 shrink-0 rounded-lg bg-neutral-100 aria-pressed:bg-neutral-300 dark:bg-neutral-800 dark:aria-pressed:bg-neutral-600 [&_svg]:size-5"
            onPointerDown={(event) => event.preventDefault()}
            onClick={run}
        >
            <Icon />
        </Button>
    );
}

function KeyboardBar({ children }: { children: React.ReactNode }) {
    const ref = useKeyboardEdge();
    return (
        <div
            ref={ref}
            role="toolbar"
            aria-label="Editor-Werkzeuge"
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 border-t border-neutral-300 bg-background p-1.5 pb-[calc(0.375rem+var(--editor-safe-bottom,0px))] dark:border-neutral-700"
        >
            {children}
        </div>
    );
}

export function MobileEditorToolbar() {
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
    const groups = blockMenu(editor, actions);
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
            {!selected && <Tool label="Block einfügen" icon={Plus} run={() => show('blocks')} />}
            <div
                key={selected ? 'format' : 'insert'}
                className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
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
                        <Tool label="Textfarbe" icon={ALargeSmall} run={() => show('color')} />
                        <Tool label="Hintergrundfarbe" icon={Highlighter} run={() => show('markerColor')} />
                        <Tool label="Link" icon={Link} run={actions.openLink} />
                        <Tool
                            label="Kommentar hinzufügen"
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
                <Tool label="Rückgängig" icon={Undo2} run={() => editor.tf.undo()} />
                <Tool label="Wiederholen" icon={Redo2} run={() => editor.tf.redo()} />
            </div>
            <Tool label="Alle Blöcke" icon={Ellipsis} run={() => show('blocks')} />
        </KeyboardBar>,
        document.body,
    );
}
