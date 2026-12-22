import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { annotationColor } from '@/components/editor/annotations';

export function AnnotationDraft({
    body,
    onChange,
    onSave,
    onCancel,
}: {
    body: string;
    onChange: (body: string) => void;
    onSave: (body: string) => Promise<void>;
    onCancel: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const input = useRef<HTMLTextAreaElement>(null);
    const cancelled = useRef(false);
    const saving = useRef(false);
    const [text, setText] = useState(body);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const timer = window.setTimeout(() => input.current?.focus(), 80);
        return () => window.clearTimeout(timer);
    }, []);
    async function save() {
        if (cancelled.current || saving.current) return;
        const trimmed = text.trim();
        if (!trimmed) {
            onCancel();
            return;
        }
        saving.current = true;
        setBusy(true);
        setError('');
        try {
            await onSave(trimmed);
        } catch {
            setError(tEditor('couldNotSavePleaseTryAgain'));
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }
    return (
        <div data-annotation contentEditable={false} className={`border-l-2 p-3 ${annotationColor('yellow').border}`}>
            <textarea
                ref={input}
                aria-label={tEditor('newMarginNote')}
                placeholder={tEditor('writeAMarginNote')}
                rows={3}
                maxLength={10000}
                value={text}
                disabled={busy}
                onChange={(event) => {
                    setText(event.target.value);
                    onChange(event.target.value);
                }}
                onBeforeInput={(event) => event.stopPropagation()}
                onPaste={(event) => event.stopPropagation()}
                onInput={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === 'Escape') {
                        cancelled.current = true;
                        onCancel();
                    }
                }}
                onBlur={() => {
                    void save();
                }}
                className="w-full resize-y bg-transparent font-['AnnotationExcalifont',sans-serif] text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-stone-700"
            />
            {error && (
                <p role="alert" className="text-xs text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}
