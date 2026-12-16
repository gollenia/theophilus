import { Pin, PinOff } from 'lucide-react';
import { DocumentShortcut } from '@/components/tree/DocumentShortcut';
import { ContextMenuItem } from '@/components/ui/context-menu';
import { useFavorite } from '@/components/workspace/useFavorite';

export function FavoriteMenuItem({
    workspace,
    article,
    onError,
}: {
    workspace: { slug: string };
    article: { id: number };
    onError: () => void;
}) {
    const { isFavorite, processing, toggleFavorite } = useFavorite(workspace, article, onError);

    return (
        <ContextMenuItem onClick={toggleFavorite} disabled={processing}>
            {isFavorite ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            {isFavorite ? 'Lösen' : 'Anpinnen'}
            <DocumentShortcut keys="Alt+F" />
        </ContextMenuItem>
    );
}
