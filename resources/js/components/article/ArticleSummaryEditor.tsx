import i18n from 'i18next';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createSummarySaveQueue } from '@/components/article/summarySaveQueue';
import { FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { update as updateArticle } from '@/routes/articles';

export function ArticleSummaryEditor({
    article,
    workspace,
    canEdit,
}: {
    article: { id: number; summary?: string | null };
    workspace: WorkspaceSummary;
    canEdit: boolean;
}) {
    const { t: tEditor } = useTranslation('editor');

    const id = useId();
    const [summary, setSummary] = useState(article.summary ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const latestSummary = useRef(summary);
    const requestContext = useRef({ workspace, article });
    requestContext.current = { workspace, article };
    const [queue] = useState(() =>
        createSummarySaveQueue({
            initial: article.summary ?? '',
            save: async (value) => {
                const response = await fetch(updateArticle.url(requestContext.current), {
                    method: 'PATCH',
                    headers: csrfHeaders(),
                    body: JSON.stringify({ summary: value || null }),
                });
                if (!response.ok) throw new Error();
                const result: { summary: string | null } = await response.json();
                return result.summary ?? '';
            },
            onSaved: (value, submitted) => {
                if (latestSummary.current === submitted) {
                    latestSummary.current = value;
                    setSummary(value);
                }
            },
            onError: () => setError(i18n.t('editor:summarySaveFailed')),
            onSaving: setSaving,
        }),
    );

    return (
        <div className="space-y-2">
            <FieldLabel htmlFor={id} className="sr-only">
                {tEditor('summary')}
            </FieldLabel>
            <Textarea
                id={id}
                value={summary}
                maxLength={2000}
                disabled={!canEdit}
                onChange={(event) => {
                    latestSummary.current = event.target.value;
                    setSummary(event.target.value);
                }}
                onBlur={() => {
                    if (!canEdit) return;
                    setError('');
                    void queue.submit(latestSummary.current);
                }}
                placeholder={tEditor('shortPageDescription')}
            />
            {saving && (
                <p role="status" className="text-xs text-muted-foreground">
                    {tEditor('saving')}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
