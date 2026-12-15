import { KEYS } from 'platejs';
import { createPlatePlugin } from 'platejs/react';

export const ListEnterPlugin = createPlatePlugin({
    key: 'listEnter',
    handlers: {
        onKeyDown: ({ editor, event }) => {
            if (
                event.key !== 'Enter' ||
                event.shiftKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                event.defaultPrevented ||
                event.nativeEvent.isComposing ||
                event.nativeEvent.keyCode === 229 ||
                !editor.selection ||
                !editor.api.block()?.[0].listStyleType ||
                editor.api.some({ match: { type: KEYS.slashInput } })
            ) {
                return false;
            }

            const target = event.target as HTMLElement;
            if (target.closest?.('[contenteditable="false"]')) return false;

            event.preventDefault();
            editor.tf.insertBreak();
            return true;
        },
    },
});
