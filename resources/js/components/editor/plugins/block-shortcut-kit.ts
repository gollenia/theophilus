import { createPlatePlugin } from 'platejs/react';
import { performBlockAction, shortcutBlockPath } from '@/components/editor/blockActions';
import { blockShortcut } from '@/components/editor/blockShortcuts';

export const BlockShortcutKit = createPlatePlugin({
    key: 'blockShortcuts',
    handlers: {
        onKeyDown: ({ editor, event }) => {
            const action = blockShortcut(event.nativeEvent);
            const selection = editor.selection;
            const target = event.target as HTMLElement;
            if (
                !action ||
                editor.dom.readOnly ||
                !selection ||
                target.closest?.('input, textarea, select, [contenteditable="false"]') ||
                selection.anchor.offset !== selection.focus.offset ||
                selection.anchor.path.join('.') !== selection.focus.path.join('.')
            )
                return false;
            event.preventDefault();
            performBlockAction(editor, shortcutBlockPath(editor, selection.anchor.path), action);
            return true;
        },
    },
});
