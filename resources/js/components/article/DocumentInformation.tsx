import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InspectorSection } from '@/components/ui/inspector-section';
import { useFormatters } from '@/i18n';

export function DocumentInformation({
    createdAt,
    updatedAt,
    wordCount,
    readingMinutes,
    children,
}: {
    createdAt?: string | null;
    updatedAt?: string | null;
    wordCount: number;
    readingMinutes: number;
    children?: ReactNode;
}) {
    const { t: tEditor } = useTranslation('editor');
    const { dateTime, number } = useFormatters();

    function formatDate(value?: string | null) {
        if (!value) return '–';
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? '–' : dateTime(date);
    }
    const rows = [
        [tEditor('created'), formatDate(createdAt)],
        [tEditor('edited'), formatDate(updatedAt)],
        [tEditor('words'), number(wordCount)],
        [tEditor('readingTime'), tEditor('minutes', { count: readingMinutes })],
    ];
    return (
        <InspectorSection defaultOpen={false} title={tEditor('documentInformation')} icon={<Info />}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 py-2 text-sm">
                {rows.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="text-right">{value}</dd>
                    </div>
                ))}
            </dl>
            {children}
        </InspectorSection>
    );
}
