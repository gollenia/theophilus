export function isWorkspaceShortcut(event: KeyboardEvent, key: string): boolean {
    return (
        !event.defaultPrevented &&
        !event.repeat &&
        !event.isComposing &&
        !event.shiftKey &&
        event.altKey &&
        (event.ctrlKey || event.metaKey) &&
        !event.getModifierState('AltGraph') &&
        event.key.toLowerCase() === key
    );
}
