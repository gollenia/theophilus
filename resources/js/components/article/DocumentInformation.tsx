import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { InspectorSection } from '@/components/ui/inspector-section';

function formatDate(value: string | null | undefined): string {
    if (!value) return '–';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? '–'
        : new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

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
    const rows = [
        ['Erstellt', formatDate(createdAt)],
        ['Bearbeitet', formatDate(updatedAt)],
        ['Wörter', new Intl.NumberFormat('de-DE').format(wordCount)],
        ['Lesezeit', `${readingMinutes} ${readingMinutes === 1 ? 'Minute' : 'Minuten'}`],
    ];
    return (
        <InspectorSection defaultOpen={false} title="Dokumentinformationen" icon={<Info />}>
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
