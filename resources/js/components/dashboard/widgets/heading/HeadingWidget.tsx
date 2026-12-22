import { useTranslation } from 'react-i18next';
import { resolveWidgetTitle } from '../../widgetTitleUtils';
export function HeadingWidget({ title }: { title?: string | null }) {
    const { t: tDash } = useTranslation('dashboard');

    return <h2 className="min-w-0 truncate text-xl font-semibold">{resolveWidgetTitle(title, tDash('heading'))}</h2>;
}
