import { resolveWidgetTitle } from '../../widgetTitleUtils';
export function HeadingWidget({ title }: { title?: string | null }) {
    return <h2 className="min-w-0 truncate text-xl font-semibold">{resolveWidgetTitle(title, 'Überschrift')}</h2>;
}
