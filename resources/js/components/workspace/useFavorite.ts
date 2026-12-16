import { router, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { destroy, store } from '@/routes/articles/favorites';
import type { FavoriteArticle } from './types';

export function useFavorite(workspace: { slug: string }, article: { id: number }, onError: () => void) {
    const { favorites = [] } = usePage<{ favorites?: FavoriteArticle[] }>().props;
    const isFavorite = favorites.some((favorite) => favorite.id === article.id);
    const [processing, setProcessing] = useState(false);
    const pending = useRef(false);

    function toggleFavorite() {
        if (pending.current) return;
        pending.current = true;
        const options = {
            only: ['favorites'],
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onError,
            onHttpException: onError,
            onNetworkError: onError,
            onFinish: () => {
                pending.current = false;
                setProcessing(false);
            },
        };
        if (isFavorite) router.delete(destroy.url({ workspace, article }), options);
        else router.post(store.url({ workspace, article }), {}, options);
    }

    return { isFavorite, processing, toggleFavorite };
}
