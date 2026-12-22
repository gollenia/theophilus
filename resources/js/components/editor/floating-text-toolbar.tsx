import { flip, offset, shift, useFloatingToolbar, useFloatingToolbarState } from '@platejs/floating';
import { triggerFloatingLink } from '@platejs/link/react';
import { TablePlugin } from '@platejs/table/react';
import { Bold, Code2, Italic, Keyboard, Link, Subscript, Superscript, Underline } from 'lucide-react';
import { KEYS } from 'platejs';
import { useEditorId, useEditorRef, useEditorSelector, useEventEditorValue, usePluginOption } from 'platejs/react';
import { useTranslation } from 'react-i18next';

import { TextColorPicker } from '@/components/editor/text-color-picker';
import { TextMarkerPicker } from '@/components/editor/text-marker-picker';
import { SelectionTagButton } from '@/components/tags/EditorTags';

export function FloatingTextToolbar() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const editorId = useEditorId();
    const focusedEditorId = useEventEditorValue('focus');
    const linkMode = usePluginOption({ key: KEYS.link }, 'mode');
    const activeMarks = useEditorSelector((currentEditor) => currentEditor.api.marks(), []);
    const multipleCellsSelected = useEditorSelector(
        (currentEditor) => (currentEditor.getApi(TablePlugin).table.getSelectedCellIds()?.length ?? 0) > 1,
        [],
    );
    const state = useFloatingToolbarState({
        editorId,
        focusedEditorId,
        hideToolbar: !!linkMode || multipleCellsSelected,
        floatingOptions: {
            placement: 'top',
            middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
        },
    });
    const { clickOutsideRef, hidden, props, ref } = useFloatingToolbar(state);

    if (hidden) return null;

    const marks = [
        { label: tEditor('bold'), mark: 'bold', Icon: Bold },
        { label: tEditor('italic'), mark: 'italic', Icon: Italic },
        { label: tEditor('underline'), mark: 'underline', Icon: Underline },
        { label: tEditor('superscript'), mark: 'superscript', Icon: Superscript },
        { label: tEditor('subscript'), mark: 'subscript', Icon: Subscript },
        { label: tEditor('inlineCode'), mark: 'code', Icon: Code2 },
        { label: tEditor('keyboard'), mark: 'kbd', Icon: Keyboard },
    ];

    return (
        <div ref={clickOutsideRef}>
            <div
                ref={ref}
                {...props}
                role="toolbar"
                aria-label={tEditor('formatText')}
                className="absolute z-50 flex w-max max-w-[90vw] flex-wrap gap-1 rounded-md border bg-popover p-1 shadow-md"
                onMouseDown={(event) => event.preventDefault()}
            >
                {marks.map(({ label, mark, Icon }) => (
                    <button
                        key={mark}
                        type="button"
                        aria-label={label}
                        aria-pressed={!!activeMarks?.[mark]}
                        title={label}
                        className="rounded p-2 hover:bg-accent aria-pressed:bg-accent"
                        onClick={() => {
                            if (mark === 'superscript') editor.tf.removeMark('subscript');
                            if (mark === 'subscript') editor.tf.removeMark('superscript');
                            editor.tf.toggleMark(mark);
                        }}
                    >
                        <Icon aria-hidden="true" className="size-4" />
                    </button>
                ))}
                <TextColorPicker />
                <TextMarkerPicker />
                <SelectionTagButton />
                <button
                    type="button"
                    aria-label={tEditor('link')}
                    title={tEditor('link')}
                    className="rounded p-2 hover:bg-accent"
                    onClick={() => triggerFloatingLink(editor, { focused: true })}
                >
                    <Link aria-hidden="true" className="size-4" />
                </button>
            </div>
        </div>
    );
}
