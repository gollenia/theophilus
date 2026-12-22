import { Pin, PinOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
    const { t } = useTranslation('workspace');
    const { isFavorite, processing, toggleFavorite } = useFavorite(workspace, article, onError);

    return (
        <ContextMenuItem onClick={toggleFavorite} disabled={processing}>
            {isFavorite ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            {isFavorite ? t('tree.unpin') : t('tree.pin')}
            <DocumentShortcut keys="Alt+F" />
        </ContextMenuItem>
    );
}
