import { usePage } from '@inertiajs/react';
import type { Value } from 'platejs';
import { useEffect, useRef, useState } from 'react';
import { templateHasContent } from '@/components/editor/template-content';
import { PagePicker } from '@/components/workspace/PagePicker';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { templateContent } from '@/routes/articles';

export function DocumentTemplatePicker({
    article,
    workspace,
    onApply,
    getSnapshot,
}: {
    article: { id: number };
    workspace: WorkspaceSummary;
    onApply: (value: Value, signal?: AbortSignal, snapshot?: string) => Promise<void>;
    getSnapshot: () => string;
}) {
    const templates = (usePage().props.templates ?? []) as { id: number; title: string }[];
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    async function apply(id: string) {
        const controller = new AbortController();
        request.current?.abort();
        request.current = controller;
        setBusy(true);
        setMessage('');
        setFailed(false);
        try {
            const snapshot = getSnapshot();
            const response = await fetch(templateContent.url({ workspace, article, template: Number(id) }), {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (!response.ok) throw new Error('Die Vorlage konnte nicht geladen werden.');
            const result = (await response.json()) as { content?: Value };
            if (!Array.isArray(result.content)) throw new Error('Die Vorlage enthält ungültige Daten.');
            if (!templateHasContent(result.content)) {
                setMessage('Die Vorlage enthält keinen Inhalt.');
                return;
            }
            await onApply(result.content, controller.signal, snapshot);
            if (!controller.signal.aborted) setMessage('Vorlage eingefügt.');
        } catch (error) {
            if (!controller.signal.aborted) {
                setFailed(true);
                setMessage(error instanceof Error ? error.message : 'Die Vorlage konnte nicht eingefügt werden.');
            }
        } finally {
            if (!controller.signal.aborted) setBusy(false);
        }
    }
    return (
        <div className="space-y-2 pt-2">
            <p className="text-sm font-medium">Vorlage einfügen</p>
            <PagePicker
                label="Vorlage einfügen"
                value={null}
                options={templates.map((template) => ({
                    value: String(template.id),
                    label: template.title || 'Ohne Titel',
                }))}
                placeholder={templates.length ? 'Vorlage wählen' : 'Keine Vorlagen vorhanden'}
                searchPlaceholder="Vorlagen suchen …"
                disabled={busy || !templates.length}
                onChange={(value) => {
                    void apply(value);
                }}
            />
            <p className="text-xs text-muted-foreground">Der Vorlageninhalt ersetzt den bisherigen Dokumentinhalt.</p>
            {message && (
                <p
                    role={failed ? 'alert' : 'status'}
                    className={`text-xs ${failed ? 'text-destructive' : 'text-muted-foreground'}`}
                >
                    {message}
                </p>
            )}
        </div>
    );
}
