import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { CollectionProperty } from './types';

export function DeletePropertyDialog({
    property,
    formulas,
    error,
    pending,
    onClose,
    onConfirm,
    onRetry,
}: {
    property: CollectionProperty | null;
    formulas: { id: number; name: string }[] | null;
    error: string;
    pending: boolean;
    onClose: () => void;
    onConfirm: () => void;
    onRetry: () => void;
}) {
    return (
        <Dialog
            open={property !== null}
            onOpenChange={(open) => {
                if (!open && !pending) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Property löschen?</DialogTitle>
                    <DialogDescription>
                        „{property?.name}“ und alle zugehörigen Werte in dieser Collection werden dauerhaft gelöscht.
                    </DialogDescription>
                </DialogHeader>
                {formulas === null ? (
                    <p className="text-sm text-muted-foreground">
                        {error ? 'Abhängigkeiten nicht verfügbar.' : 'Abhängigkeiten werden geprüft …'}
                    </p>
                ) : formulas.length > 0 ? (
                    <div className="space-y-2 text-sm">
                        <p>
                            Diese Formeln verwenden die Property und können danach nicht mehr berechnet werden, bis sie
                            angepasst werden:
                        </p>
                        <ul className="list-disc pl-5">
                            {formulas.map((formula) => (
                                <li key={formula.id}>{formula.name}</li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">Keine Formeln sind von dieser Property abhängig.</p>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    {formulas === null && error && (
                        <Button type="button" variant="outline" onClick={onRetry}>
                            Erneut versuchen
                        </Button>
                    )}
                    <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
                        Abbrechen
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={pending || formulas === null}
                        onClick={onConfirm}
                    >
                        {pending ? 'Wird gelöscht …' : 'Property löschen'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
