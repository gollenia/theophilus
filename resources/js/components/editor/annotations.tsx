import i18n from 'i18next';
import { Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export type Annotation = { id: number; block_id: string; body: string; annotation_color: string };
export const annotationColors: Record<string, { background: string; border: string }> = {
    red: { background: 'bg-red-400', border: 'border-l-red-400' },
    orange: { background: 'bg-orange-400', border: 'border-l-orange-400' },
    amber: { background: 'bg-amber-400', border: 'border-l-amber-400' },
    yellow: { background: 'bg-yellow-400', border: 'border-l-yellow-400' },
    lime: { background: 'bg-lime-400', border: 'border-l-lime-400' },
    green: { background: 'bg-green-400', border: 'border-l-green-400' },
    emerald: { background: 'bg-emerald-400', border: 'border-l-emerald-400' },
    teal: { background: 'bg-teal-400', border: 'border-l-teal-400' },
    cyan: { background: 'bg-cyan-400', border: 'border-l-cyan-400' },
    sky: { background: 'bg-sky-400', border: 'border-l-sky-400' },
    blue: { background: 'bg-blue-400', border: 'border-l-blue-400' },
    indigo: { background: 'bg-indigo-400', border: 'border-l-indigo-400' },
    violet: { background: 'bg-violet-400', border: 'border-l-violet-400' },
    purple: { background: 'bg-purple-400', border: 'border-l-purple-400' },
    fuchsia: { background: 'bg-fuchsia-400', border: 'border-l-fuchsia-400' },
    pink: { background: 'bg-pink-400', border: 'border-l-pink-400' },
    rose: { background: 'bg-rose-400', border: 'border-l-rose-400' },
    neutral: { background: 'bg-neutral-400', border: 'border-l-neutral-400' },
};

export function annotationColor(name: string) {
    return annotationColors[name === 'gray' ? 'neutral' : name] ?? annotationColors.neutral;
}

export function InlineAnnotation({
    item,
    canEdit,
    onSave,
    onDelete,
}: {
    item: Annotation;
    canEdit: boolean;
    onSave: (id: number, body: string, color: string) => Promise<void>;
    onDelete: (id: number) => Promise<void>;
}) {
    const { t: tEditor } = useTranslation('editor');

    const textRef = useRef<HTMLDivElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (textRef.current && document.activeElement !== textRef.current) {
            textRef.current.textContent = item.body;
        }
    }, [item.body]);

    async function saveText() {
        // biome-ignore lint/performance/useDomNodeTextContent: innerText preserves line breaks entered in the editable annotation.
        const body = textRef.current?.innerText.trim() ?? '';
        if (!body) {
            if (textRef.current) textRef.current.textContent = item.body;
            setError(i18n.t('editor:noteEmpty'));
            return;
        }
        if (body === item.body) return;
        setBusy(true);
        setError('');
        try {
            await onSave(item.id, body, item.annotation_color);
        } catch {
            setError(tEditor('couldNotSaveLeaveTheText'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div
            className={`group/annotation relative border-l-2 p-3 pr-9 text-xs text-black dark:text-white ${annotationColor(item.annotation_color).border}`}
            contentEditable={false}
            data-annotation
        >
            {/* biome-ignore lint/a11y/useSemanticElements: A contenteditable textbox is required for direct inline editing. */}
            <div
                ref={textRef}
                role="textbox"
                tabIndex={canEdit ? 0 : -1}
                aria-label={tEditor('marginNote')}
                aria-multiline="true"
                aria-readonly={!canEdit}
                aria-disabled={busy || undefined}
                contentEditable={canEdit && !busy ? 'plaintext-only' : false}
                suppressContentEditableWarning
                className="min-w-0 whitespace-pre-wrap break-words rounded font-['AnnotationExcalifont',sans-serif] outline-none focus-visible:ring-2 focus-visible:ring-stone-700"
                onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === 'Escape') {
                        event.currentTarget.textContent = item.body;
                        event.currentTarget.blur();
                    }
                }}
                onBeforeInput={(event) => event.stopPropagation()}
                onPaste={(event) => event.stopPropagation()}
                onInput={(event) => event.stopPropagation()}
                onBlur={() => {
                    if (canEdit) void saveText();
                }}
            >
                {item.body}
            </div>
            {canEdit && (
                <div className="absolute top-1 right-1 flex opacity-0 transition-opacity group-hover/annotation:opacity-100 group-focus-within/annotation:opacity-100">
                    <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label={tEditor('deleteMarginNote')}
                        title={tEditor('deleteMarginNote')}
                        disabled={busy}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            setBusy(true);
                            setError('');
                            void onDelete(item.id)
                                .catch(() => setError(tEditor('couldNotDelete')))
                                .finally(() => setBusy(false));
                        }}
                    >
                        <Trash2 aria-hidden="true" />
                    </Button>
                </div>
            )}
            {error && (
                <p role="alert" className="mt-1 text-xs text-red-800 dark:text-red-300">
                    {error}
                </p>
            )}
        </div>
    );
}
