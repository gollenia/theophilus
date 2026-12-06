import { router, usePage } from '@inertiajs/react';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { ContextMenuItem } from '@/components/ui/context-menu';
import type { FavoriteArticle } from '@/components/workspace/types';
import { destroy, store } from '@/routes/articles/favorites';

export function FavoriteMenuItem({
    workspace,
    article,
    onError,
}: {
    workspace: { slug: string };
    article: { id: number };
    onError: () => void;
}) {
    const { favorites = [] } = usePage<{ favorites?: FavoriteArticle[] }>().props;
    const isFavorite = favorites.some((favorite) => favorite.id === article.id);
    const [processing, setProcessing] = useState(false);

    function toggleFavorite() {
        const options = {
            only: ['favorites'],
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onError,
            onHttpException: onError,
            onNetworkError: onError,
            onFinish: () => setProcessing(false),
        };
        if (isFavorite) router.delete(destroy.url({ workspace, article }), options);
        else router.post(store.url({ workspace, article }), {}, options);
    }

    return (
        <ContextMenuItem onClick={toggleFavorite} disabled={processing}>
            <Star aria-hidden="true" className={isFavorite ? 'size-4 fill-current' : 'size-4'} />
            {isFavorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
        </ContextMenuItem>
    );
}
