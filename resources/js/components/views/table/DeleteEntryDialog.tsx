import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { CollectionEntry } from './types';

export function DeleteEntryDialog({
    entry,
    isDeleting,
    onClose,
    onDelete,
}: {
    entry: CollectionEntry | null;
    isDeleting: boolean;
    onClose: () => void;
    onDelete: () => void;
}) {
    const { t: tView } = useTranslation('collections');

    return (
        <Dialog
            open={entry !== null}
            onOpenChange={(open) => {
                if (!open && !isDeleting) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{tView('deleteEntry')}</DialogTitle>
                    <DialogDescription>
                        {tView('deleteEntryHint', { name: entry?.title || tView('unnamed') })}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" disabled={isDeleting} onClick={() => onClose()}>
                        {tView('cancel')}
                    </Button>
                    <Button type="button" variant="destructive" disabled={isDeleting} onClick={() => onDelete()}>
                        {isDeleting ? tView('deleting') : tView('delete')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
