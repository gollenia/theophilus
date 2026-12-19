export function resolveWidgetTitle(title: string | null | undefined, defaultTitle: string): string {
    return title?.trim() || defaultTitle;
}
