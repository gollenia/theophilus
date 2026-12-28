import type { PlateEditor } from 'platejs/react';
import { type RefObject, useState } from 'react';
import { toggleContentIndent } from '@/components/editor/toggle-structure';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { store as storeMedia } from '@/routes/articles/media';

export function useImageUpload(
    editor: PlateEditor,
    workspace: WorkspaceSummary,
    article: { id: number },
    savedSelection: RefObject<PlateEditor['selection']>,
) {
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);

    async function uploadImage(file: File, folderId: number | null): Promise<void> {
        setUploading(true);
        setError('');
        const data = new FormData();
        data.append('image', file);
        if (folderId !== null) data.append('folder_id', String(folderId));
        try {
            const response = await fetch(storeMedia.url({ workspace, article }), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN':
                        window.document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: data,
            });
            if (!response.ok) throw new Error();
            const asset: { id: number } = await response.json();
            if (savedSelection.current) editor.tf.select(savedSelection.current);
            const path = editor.api.block()?.[1];
            const indent = path ? toggleContentIndent(editor.children, path[0]) : undefined;
            editor.tf.insertNodes({
                type: 'img',
                asset_id: asset.id,
                url: '',
                ...(indent ? { indent } : {}),
                children: [{ text: '' }],
            });
            editor.tf.focus();
        } catch {
            setError('Das Bild konnte nicht hochgeladen werden. Erlaubt sind JPG, PNG und WebP bis 10 MB.');
        } finally {
            setUploading(false);
        }
    }

    return { error, uploading, uploadImage };
}
