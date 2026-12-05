import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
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
    const id = useId();
    const [summary, setSummary] = useState(article.summary ?? '');
    const [saved, setSaved] = useState(article.summary ?? '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function save() {
        setSaving(true);
        setError('');
        try {
            const response = await fetch(updateArticle.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ summary: summary.trim() || null }),
            });
            if (!response.ok) throw new Error();
            const result = await response.json();
            setSummary(result.summary ?? '');
            setSaved(result.summary ?? '');
        } catch {
            setError('Die Kurzfassung konnte nicht gespeichert werden.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mt-5 space-y-2">
            <FieldLabel htmlFor={id}>Kurzfassung</FieldLabel>
            <Textarea
                id={id}
                value={summary}
                maxLength={2000}
                disabled={!canEdit || saving}
                onChange={(event) => setSummary(event.target.value)}
                placeholder="Kurze Beschreibung der Seite"
            />
            {canEdit && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || summary === saved}
                    onClick={() => void save()}
                >
                    {saving ? 'Speichern …' : 'Kurzfassung speichern'}
                </Button>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
