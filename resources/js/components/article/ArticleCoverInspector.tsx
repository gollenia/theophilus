import { router, useForm } from '@inertiajs/react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { CoverArticle } from '@/components/article/ArticleCoverImage';
import { coverFocus, focusFromPoint } from '@/components/article/coverFocus';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/button';
import { destroy, focus as saveCoverFocus, select, show, store } from '@/routes/articles/cover-image';

export function ArticleCoverInspector({
    article,
    workspace,
    canEdit,
}: {
    article: CoverArticle;
    workspace: { slug: string };
    canEdit: boolean;
}) {
    const fileInput = useRef<HTMLInputElement>(null);
    const pendingFocus = useRef(false);
    const dragging = useRef<{
        pointerId: number;
        original: { x: number; y: number };
        current: { x: number; y: number };
    } | null>(null);
    const [point, setPoint] = useState(() => coverFocus(article.cover_focus_x, article.cover_focus_y));
    const [savingFocus, setSavingFocus] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [error, setError] = useState('');
    const form = useForm<{ image: File | null }>({ image: null });
    const parameters = { workspace, article };
    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset optimistic focus when the article or image changes.
    useEffect(() => {
        dragging.current = null;
        setPoint(coverFocus(article.cover_focus_x, article.cover_focus_y));
    }, [article.id, article.cover_media_id, article.cover_image_path, article.cover_focus_x, article.cover_focus_y]);

    function upload(file: File | undefined) {
        if (!file || form.processing) return;
        form.transform(() => ({ image: file }));
        form.post(store.url(parameters), {
            forceFormData: true,
            preserveScroll: true,
            onFinish: () => {
                if (fileInput.current) fileInput.current.value = '';
            },
        });
    }
    function remove() {
        if (removing) return;
        setRemoving(true);
        setError('');
        router.delete(destroy.url(parameters), {
            preserveScroll: true,
            onError: () => setError('Das Bild konnte nicht entfernt werden.'),
            onFinish: () => setRemoving(false),
        });
    }
    function updateFocus(next: { x: number; y: number }) {
        if (!canEdit || pendingFocus.current) return;
        pendingFocus.current = true;
        setSavingFocus(true);
        setPoint(next);
        setError('');
        router.patch(
            saveCoverFocus.url(parameters),
            { ...next, cover_media_id: article.cover_media_id ?? null },
            {
                preserveScroll: true,
                onError: (errors) => {
                    setPoint(coverFocus(article.cover_focus_x, article.cover_focus_y));
                    setError(errors.focus || 'Der Bildfokus konnte nicht gespeichert werden.');
                },
                onFinish: () => {
                    pendingFocus.current = false;
                    setSavingFocus(false);
                },
            },
        );
    }
    function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const offsets: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
        };
        const offset = offsets[event.key];
        if (!offset) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        updateFocus(coverFocus(point.x + offset[0] * step, point.y + offset[1] * step));
    }
    function pointAt(event: PointerEvent<HTMLButtonElement>) {
        const image = event.currentTarget.querySelector('img');
        return image ? focusFromPoint(event.clientX, event.clientY, image.getBoundingClientRect()) : null;
    }
    function startDrag(event: PointerEvent<HTMLButtonElement>) {
        if (!canEdit || pendingFocus.current || event.button !== 0 || dragging.current) return;
        const next = pointAt(event);
        if (!next) return;
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = { pointerId: event.pointerId, original: point, current: next };
        setPoint(next);
    }
    function moveDrag(event: PointerEvent<HTMLButtonElement>) {
        if (dragging.current?.pointerId !== event.pointerId) return;
        const next = pointAt(event);
        if (!next) return;
        dragging.current.current = next;
        setPoint(next);
    }
    function endDrag(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
        const drag = dragging.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        dragging.current = null;
        if (cancelled) {
            setPoint(drag.original);
            return;
        }
        const next = pointAt(event) ?? drag.current;
        if (next.x === drag.original.x && next.y === drag.original.y) setPoint(next);
        else updateFocus(next);
    }
    return (
        <div className="space-y-3 pt-2">
            {article.cover_image_path ? (
                <>
                    <button
                        type="button"
                        className="block w-fit max-w-full touch-none cursor-crosshair overflow-hidden rounded-md border border-neutral-300 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default"
                        disabled={!canEdit}
                        aria-busy={savingFocus}
                        aria-label={`Bildfokus: ${point.x} Prozent von links, ${point.y} Prozent von oben. Mit den Pfeiltasten ändern.`}
                        onKeyDown={onKeyDown}
                        onPointerDown={startDrag}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={(event) => endDrag(event, true)}
                        onLostPointerCapture={(event) => endDrag(event, true)}
                    >
                        <span className="relative block">
                            <img
                                alt=""
                                draggable={false}
                                className="block h-auto max-h-56 w-auto max-w-full"
                                src={show.url(parameters, {
                                    query: { size: 'card', v: article.cover_media_id ?? article.updated_at ?? '' },
                                })}
                            />
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/40 shadow-md"
                                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                            />
                        </span>
                    </button>
                    {canEdit && (
                        <p className="text-xs text-muted-foreground">
                            Klicke auf das Motiv oder ziehe den Punkt an die gewünschte Stelle.
                        </p>
                    )}
                </>
            ) : (
                <p className="text-sm text-muted-foreground">Kein Beitragsbild ausgewählt.</p>
            )}
            {canEdit && (
                <div className="flex flex-wrap gap-2">
                    <input
                        ref={fileInput}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        aria-label="Bilddatei auswählen"
                        tabIndex={-1}
                        onChange={(event) => upload(event.target.files?.[0])}
                    />
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={form.processing || removing || savingFocus}
                        onClick={() => setPickerOpen(true)}
                    >
                        <ImagePlus />
                        {form.processing
                            ? 'Wird hochgeladen …'
                            : article.cover_image_path
                              ? 'Bild ändern'
                              : 'Bild hinzufügen'}
                    </Button>
                    {article.cover_image_path && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={form.processing || removing || savingFocus}
                            onClick={remove}
                        >
                            <Trash2 /> Entfernen
                        </Button>
                    )}
                </div>
            )}
            {(error || form.errors.image) && (
                <p role="alert" className="text-sm text-destructive">
                    {error || form.errors.image}
                </p>
            )}
            {canEdit && (
                <MediaPicker
                    workspace={workspace}
                    open={pickerOpen}
                    onOpenChange={setPickerOpen}
                    onUpload={() => {
                        setPickerOpen(false);
                        fileInput.current?.click();
                    }}
                    onSelect={(asset) => {
                        setPickerOpen(false);
                        setError('');
                        router.put(
                            select.url(parameters),
                            { media_asset_id: asset.id },
                            {
                                preserveScroll: true,
                                onError: () => setError('Das Bild konnte nicht übernommen werden.'),
                            },
                        );
                    }}
                />
            )}
        </div>
    );
}
