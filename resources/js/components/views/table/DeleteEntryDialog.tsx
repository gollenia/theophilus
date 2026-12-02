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
    return (
        <Dialog
            open={entry !== null}
            onOpenChange={(open) => {
                if (!open && !isDeleting) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Eintrag löschen?</DialogTitle>
                    <DialogDescription>
                        „{entry?.title || 'Unbenannt'}“ und seine zugehörige Seite werden gelöscht.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" disabled={isDeleting} onClick={() => onClose()}>
                        Abbrechen
                    </Button>
                    <Button type="button" variant="destructive" disabled={isDeleting} onClick={() => onDelete()}>
                        {isDeleting ? 'Wird gelöscht …' : 'Löschen'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
