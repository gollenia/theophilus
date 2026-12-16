export function createInboxTitleIndicator(initialTitle: string) {
    let title = initialTitle;
    let lastWritten = initialTitle;

    return {
        update(currentTitle: string, hidden: boolean, unreadCount: number): string {
            if (currentTitle !== lastWritten) title = currentTitle;
            lastWritten = hidden && unreadCount > 0 ? `(${unreadCount}) ${title}` : title;
            return lastWritten;
        },
        restore(currentTitle: string): string {
            return currentTitle === lastWritten ? title : currentTitle;
        },
    };
}
