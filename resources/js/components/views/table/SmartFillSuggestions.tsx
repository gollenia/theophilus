import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';

export type SmartFillSuggestion = {
    article_id: number;
    value: string | number | null;
    option_ids: number[];
    reason: string;
    revision: number;
};

export function SmartFillSuggestions({
    results,
    entries,
    property,
    approved,
    busy,
    onChange,
}: {
    results: SmartFillSuggestion[];
    entries: CollectionEntry[];
    property?: CollectionProperty;
    approved: number[];
    busy: boolean;
    onChange: (id: number, checked: boolean) => void;
}) {
    const { t: tView } = useTranslation('collections');

    if (!results.length) return <p className="text-sm text-muted-foreground">{tView('noSuggestions')}</p>;
    return (
        <div className="space-y-2">
            {results.map((item) => {
                const value = item.option_ids.length
                    ? item.option_ids
                          .map((id) => property?.options.find((option) => option.id === id)?.label ?? '')
                          .filter(Boolean)
                          .join(', ')
                    : String(item.value ?? '');
                return (
                    <label
                        key={item.article_id}
                        htmlFor={`smart-result-${item.article_id}`}
                        className="flex items-start gap-3 rounded-md border border-neutral-300 p-3 dark:border-neutral-700"
                    >
                        <Checkbox
                            id={`smart-result-${item.article_id}`}
                            className="mt-1"
                            checked={approved.includes(item.article_id)}
                            disabled={busy}
                            onCheckedChange={(checked) => onChange(item.article_id, checked)}
                        />
                        <span className="min-w-0 text-sm">
                            <span className="block font-medium">
                                {entries.find((entry) => entry.id === item.article_id)?.title || tView('unnamed')}
                            </span>
                            <span className="mt-1 block break-words">{value}</span>
                            {item.reason && (
                                <span className="mt-1 block text-xs text-muted-foreground">{item.reason}</span>
                            )}
                        </span>
                    </label>
                );
            })}
        </div>
    );
}
