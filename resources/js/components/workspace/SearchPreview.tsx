import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { SearchResult } from './searchTypes';

export function SearchPreview({ result }: { result?: SearchResult }) {
    const { t } = useTranslation(['workspace', 'navigation']);
    if (!result) return <p className="p-5 text-sm text-muted-foreground">{t('search.preview')}</p>;

    return (
        <div className="space-y-4 p-5">
            {result.cover_url && (
                <img
                    src={result.cover_url}
                    alt=""
                    className="h-28 w-full rounded-md object-cover"
                    style={{ objectPosition: `${result.cover_focus_x ?? 50}% ${result.cover_focus_y ?? 50}%` }}
                />
            )}
            <div className="flex items-center gap-2">
                <ArticleIcon article={result} uploadUrl={result.icon_url ?? undefined} className="size-6 shrink-0" />
                <h3 className="truncate font-semibold">{result.title || t('navigation:unnamed')}</h3>
            </div>
            {result.workspace_name && <p className="text-xs text-muted-foreground">{result.workspace_name}</p>}
            {result.block_id && result.excerpt && (
                <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
                    {result.heading_path && <p className="font-medium">{result.heading_path}</p>}
                    <p className="whitespace-pre-wrap break-words">{result.excerpt}</p>
                </div>
            )}
            {result.preview && (
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{result.preview}</p>
            )}
        </div>
    );
}
