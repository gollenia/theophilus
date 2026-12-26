export type ViewPresentation =
    | 'table'
    | 'cards'
    | 'board'
    | 'timeline'
    | 'map'
    | 'calendar'
    | 'gantt'
    | 'list'
    | 'matching'
    | 'dashboard';

type ViewStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readViewPresentation(storage: ViewStorage, key: string): ViewPresentation {
    try {
        const value = storage.getItem(key);
        if (
            value === 'cards' ||
            value === 'board' ||
            value === 'timeline' ||
            value === 'map' ||
            value === 'calendar' ||
            value === 'list' ||
            value === 'matching' ||
            value === 'dashboard' ||
            value === 'gantt'
        )
            return value;
    } catch {
        /* Storage may be unavailable. */
    }
    return 'table';
}

export function saveViewPresentation(storage: ViewStorage, key: string, presentation: ViewPresentation): void {
    try {
        storage.setItem(key, presentation);
    } catch {
        /* Keep the selection for the current visit. */
    }
}

export function availableViewPresentation(
    presentation: ViewPresentation,
    availableViews: ViewPresentation[],
): ViewPresentation {
    return presentation === 'table' || availableViews.includes(presentation) ? presentation : 'table';
}
