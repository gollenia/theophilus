import { router, useForm } from '@inertiajs/react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { destroy, show, store } from '@/routes/articles/cover-image';

interface Props {
    article: { id: number; title: string; cover_image_path?: string | null; updated_at?: string | null };
    workspace: { slug: string };
    canEdit: boolean;
}

export function ArticleCoverImage({ article, workspace, canEdit }: Props) {
    const fileInput = useRef<HTMLInputElement>(null);
    const [removing, setRemoving] = useState(false);
    const form = useForm<{ image: File | null }>({ image: null });
    const parameters = { workspace, article };

    function upload(file: File | undefined): void {
        if (!file || form.processing) return;
        form.transform(() => ({ image: file }));
        form.post(store.url(parameters), {
            forceFormData: true,
            preserveScroll: true,
            onFinish: () => { if (fileInput.current) fileInput.current.value = ''; },
        });
    }

    function remove(): void {
        if (removing) return;
        setRemoving(true);
        router.delete(destroy.url(parameters), { preserveScroll: true, onFinish: () => setRemoving(false) });
    }

    return <div className="mb-6 space-y-3">
        {article.cover_image_path && <img alt={`Bild zu ${article.title || 'diesem Eintrag'}`} className="max-h-80 w-full rounded-lg object-cover" src={show.url(parameters, { query: { v: article.updated_at ?? '' } })} />}
        {canEdit && <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Bilddatei auswählen" onChange={(event) => upload(event.target.files?.[0])} />
            <Button type="button" size="sm" variant="outline" disabled={form.processing || removing} onClick={() => fileInput.current?.click()}><ImagePlus />{form.processing ? 'Wird hochgeladen …' : article.cover_image_path ? 'Bild ändern' : 'Bild hinzufügen'}</Button>
            {article.cover_image_path && <Button type="button" size="sm" variant="ghost" disabled={form.processing || removing} onClick={remove}><Trash2 />Bild entfernen</Button>}
            <span className="text-xs text-muted-foreground">JPG, PNG oder WebP · max. 10 MB</span>
        </div>}
        {form.errors.image && <p role="alert" className="text-sm text-destructive">{form.errors.image}</p>}
    </div>;
}
