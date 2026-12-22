import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function MusicToolbarActions({
    canTranspose,
    displayedKey,
    semitones,
    onTranspose,
    onEdit,
}: {
    canTranspose: boolean;
    displayedKey: string | null;
    semitones: number;
    onTranspose: (change: number) => void;
    onEdit?: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <>
            {canTranspose && (
                <>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="size-7"
                        aria-label={tEditor('transposeDownOneSemitone')}
                        onClick={(event) => {
                            event.stopPropagation();
                            onTranspose(-1);
                        }}
                    >
                        −
                    </Button>
                    <span className="flex items-center px-1 text-xs" aria-live="polite">
                        <span className="sr-only">
                            {displayedKey ? `${tEditor('key')}: ` : tEditor('keyNotSpecified')}
                        </span>
                        {displayedKey ?? '–'}
                        {semitones !== 0 ? ` (${semitones > 0 ? '+' : ''}${semitones})` : ''}
                    </span>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="size-7"
                        aria-label={tEditor('transposeUpOneSemitone')}
                        onClick={(event) => {
                            event.stopPropagation();
                            onTranspose(1);
                        }}
                    >
                        +
                    </Button>
                </>
            )}
            {onEdit && (
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="size-7"
                    aria-label={tEditor('editMusicBlock')}
                    title={tEditor('edit')}
                    onClick={(event) => {
                        event.stopPropagation();
                        onEdit();
                    }}
                >
                    <Pencil aria-hidden="true" />
                </Button>
            )}
        </>
    );
}
