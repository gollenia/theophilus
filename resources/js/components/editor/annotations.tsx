import { Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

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
    onEditColor,
}: {
    item: Annotation;
    canEdit: boolean;
    onSave: (id: number, body: string, color: string) => Promise<void>;
    onDelete: (id: number) => Promise<void>;
    onEditColor?: () => void;
}) {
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
            setError('Die Annotation darf nicht leer sein.');
            return;
        }
        if (body === item.body) return;
        setBusy(true);
        setError('');
        try {
            await onSave(item.id, body, item.annotation_color);
        } catch {
            setError('Speichern fehlgeschlagen. Zum erneuten Versuch bitte das Textfeld verlassen.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <div
            className={`group/annotation relative border-l-2 p-3 pr-9 text-xs text-black dark:text-white ${annotationColor(item.annotation_color).border}`}
            contentEditable={false}
        >
            {/* biome-ignore lint/a11y/useSemanticElements: A contenteditable textbox is required for direct inline editing. */}
            <div
                ref={textRef}
                role="textbox"
                tabIndex={canEdit ? 0 : -1}
                aria-label="Annotation"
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
                    {onEditColor && (
                        <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label="Annotationsfarbe ändern"
                            title="Annotationsfarbe ändern"
                            disabled={busy}
                            onClick={onEditColor}
                        >
                            <Pencil aria-hidden="true" />
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label="Annotation löschen"
                        title="Annotation löschen"
                        disabled={busy}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            setBusy(true);
                            setError('');
                            void onDelete(item.id)
                                .catch(() => setError('Löschen fehlgeschlagen.'))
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

export function AnnotationDialog({
    annotations,
    canEdit,
    onClose,
    onSave,
    onDelete,
}: {
    annotations: Annotation[];
    canEdit: boolean;
    onClose: () => void;
    onSave: (id: number | null, body: string, color: string) => Promise<void>;
    onDelete: (id: number) => Promise<void>;
}) {
    const [editing, setEditing] = useState<number | null>(null);
    const [body, setBody] = useState('');
    const [color, setColor] = useState('yellow');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function perform(action: () => Promise<void>) {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch {
            setError('Die Annotation konnte nicht gespeichert werden.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Annotationen</DialogTitle>
                    <DialogDescription>Notizen zu diesem Block.</DialogDescription>
                </DialogHeader>
                {annotations.map((item) => (
                    <InlineAnnotation
                        key={item.id}
                        item={item}
                        canEdit={canEdit}
                        onSave={onSave}
                        onDelete={onDelete}
                        onEditColor={() => {
                            setEditing(item.id);
                            setBody(item.body);
                            setColor(item.annotation_color === 'gray' ? 'neutral' : item.annotation_color);
                        }}
                    />
                ))}
                {canEdit && (
                    <form
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void perform(async () => {
                                await onSave(editing, body.trim(), color);
                                setBody('');
                                setEditing(null);
                            });
                        }}
                    >
                        <label className="block text-sm" htmlFor="annotation-body">
                            {editing ? 'Annotation bearbeiten' : 'Neue Annotation'}
                        </label>
                        <Textarea
                            id="annotation-body"
                            className="font-['AnnotationExcalifont',sans-serif]"
                            value={body}
                            maxLength={10000}
                            onChange={(event) => setBody(event.target.value)}
                        />
                        <fieldset>
                            <legend className="text-sm">Farbe</legend>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {Object.entries(annotationColors).map(([name, value]) => (
                                    <button
                                        key={name}
                                        type="button"
                                        aria-label={name}
                                        aria-pressed={color === name}
                                        className={`size-7 rounded-full border border-stone-400 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 ${value.background}`}
                                        onClick={() => setColor(name)}
                                    />
                                ))}
                            </div>
                        </fieldset>
                        <div className="flex gap-2">
                            <Button disabled={busy || !body.trim()} type="submit">
                                Speichern
                            </Button>
                            {editing && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        setEditing(null);
                                        setBody('');
                                    }}
                                >
                                    Abbrechen
                                </Button>
                            )}
                        </div>
                    </form>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}
