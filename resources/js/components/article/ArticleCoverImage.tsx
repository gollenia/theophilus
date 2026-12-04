import { router, useForm } from '@inertiajs/react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/button';
import { destroy, select, show, store } from '@/routes/articles/cover-image';

interface Props {
    article: { id: number; title: string; cover_image_path?: string | null; updated_at?: string | null };
    workspace: { slug: string };
    canEdit: boolean;
    variant?: 'standard' | 'cover';
    children?: ReactNode;
}

export function ArticleCoverImage({ article, workspace, canEdit, variant = 'standard', children }: Props) {
    const fileInput = useRef<HTMLInputElement>(null);
    const [removing, setRemoving] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [selectError, setSelectError] = useState('');
    const form = useForm<{ image: File | null }>({ image: null });
    const parameters = { workspace, article };

    function upload(file: File | undefined): void {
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

    function remove(): void {
        if (removing) return;
        setRemoving(true);
        router.delete(destroy.url(parameters), { preserveScroll: true, onFinish: () => setRemoving(false) });
    }

    return (
        <div
            className={
                variant === 'cover'
                    ? 'group relative flex min-h-80 flex-col justify-end overflow-hidden bg-slate-800 text-white'
                    : 'group relative mb-6 space-y-3'
            }
        >
            {article.cover_image_path && (
                <img
                    alt={`Bild zu ${article.title || 'diesem Eintrag'}`}
                    className={
                        variant === 'cover'
                            ? 'absolute inset-0 h-full w-full object-cover'
                            : 'max-h-80 w-full rounded-lg object-cover'
                    }
                    src={show.url(parameters, { query: { v: article.updated_at ?? '' } })}
                />
            )}
            {variant === 'cover' && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"
                />
            )}
            {children && <div className="relative z-10">{children}</div>}
            {canEdit && (
                <div
                    className={
                        article.cover_image_path
                            ? 'pointer-events-none absolute top-3 right-3 z-20 flex flex-wrap justify-end gap-2 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100'
                            : variant === 'cover'
                              ? 'absolute top-3 right-3 z-20 flex gap-2'
                              : 'flex flex-wrap items-center gap-2'
                    }
                >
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
                        className={
                            article.cover_image_path || variant === 'cover'
                                ? 'bg-background/90 text-foreground shadow-sm'
                                : undefined
                        }
                        disabled={form.processing || removing}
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
                            className="bg-background/90 text-foreground shadow-sm"
                            disabled={form.processing || removing}
                            onClick={remove}
                        >
                            <Trash2 />
                            Bild entfernen
                        </Button>
                    )}
                </div>
            )}
            {form.errors.image && (
                <p
                    role="alert"
                    className={
                        variant === 'cover'
                            ? 'relative z-10 px-6 pb-4 text-sm text-red-200'
                            : 'text-sm text-destructive'
                    }
                >
                    {form.errors.image}
                </p>
            )}
            {selectError && (
                <p role="alert" className="relative z-10 text-sm text-destructive">
                    {selectError}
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
                        setSelectError('');
                        router.put(
                            select.url(parameters),
                            { media_asset_id: asset.id },
                            {
                                preserveScroll: true,
                                onError: () => setSelectError('Das Bild konnte nicht übernommen werden.'),
                            },
                        );
                    }}
                />
            )}
        </div>
    );
}
