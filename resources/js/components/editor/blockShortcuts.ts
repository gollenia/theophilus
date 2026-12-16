export type BlockShortcutAction = 'duplicate' | 'move-up' | 'move-down' | 'insert-above' | 'insert-below' | 'delete';

export function blockShortcut(
    event: Pick<
        KeyboardEvent,
        | 'key'
        | 'altKey'
        | 'ctrlKey'
        | 'metaKey'
        | 'shiftKey'
        | 'repeat'
        | 'isComposing'
        | 'defaultPrevented'
        | 'getModifierState'
    >,
): BlockShortcutAction | null {
    if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        !event.altKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.getModifierState('AltGraph')
    )
        return null;
    if (event.shiftKey) {
        if (event.key.toLowerCase() === 'd') return 'duplicate';
        if (event.key === 'ArrowUp') return 'insert-above';
        if (event.key === 'ArrowDown') return 'insert-below';
    } else {
        if (event.key === 'ArrowUp') return 'move-up';
        if (event.key === 'ArrowDown') return 'move-down';
        if (event.key === 'Backspace') return 'delete';
    }
    return null;
}
