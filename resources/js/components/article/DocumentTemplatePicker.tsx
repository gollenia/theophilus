import i18n from 'i18next';
import type { Value } from 'platejs';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAvailableTemplates } from '@/components/article/useAvailableTemplates';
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
    article: { id: number; collection_id?: number | null };
    workspace: WorkspaceSummary;
    onApply: (value: Value, signal?: AbortSignal, snapshot?: string) => Promise<void>;
    getSnapshot: () => string;
}) {
    const { t: tEditor } = useTranslation('editor');

    const templates = useAvailableTemplates(article.collection_id);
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
            if (!response.ok) throw new Error(i18n.t('editor:templateFailed'));
            const result = (await response.json()) as { content?: Value };
            if (!Array.isArray(result.content)) throw new Error(tEditor('theTemplateContainsInvalidData'));
            if (!templateHasContent(result.content)) {
                setMessage(tEditor('theTemplateIsEmpty'));
                return;
            }
            await onApply(result.content, controller.signal, snapshot);
            if (!controller.signal.aborted) setMessage(tEditor('templateInserted'));
        } catch (error) {
            if (!controller.signal.aborted) {
                setFailed(true);
                setMessage(error instanceof Error ? error.message : tEditor('couldNotInsertTheTemplate'));
            }
        } finally {
            if (!controller.signal.aborted) setBusy(false);
        }
    }
    return (
        <div className="space-y-2 pt-2">
            <p className="text-sm font-medium">{tEditor('insertTemplate')}</p>
            <PagePicker
                label={tEditor('insertTemplate')}
                value={null}
                options={templates.map((template) => ({
                    value: String(template.id),
                    label: template.title || tEditor('untitled'),
                }))}
                placeholder={templates.length ? tEditor('chooseTemplate') : tEditor('noTemplatesAvailable')}
                searchPlaceholder={tEditor('searchTemplates')}
                disabled={busy || !templates.length}
                onChange={(value) => {
                    void apply(value);
                }}
            />
            <p className="text-xs text-muted-foreground">{tEditor('replaceDocumentHint')}</p>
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
