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
    const { t: tView } = useTranslation('collections');

    return (
        <Dialog
            open={property !== null}
            onOpenChange={(open) => {
                if (!open && !pending) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{tView('deletePropertyTitle')}</DialogTitle>
                    <DialogDescription>{tView('deletePropertyHint', { name: property?.name })}</DialogDescription>
                </DialogHeader>
                {formulas === null ? (
                    <p className="text-sm text-muted-foreground">
                        {error ? tView('dependenciesFailed') : tView('dependenciesLoading')}
                    </p>
                ) : formulas.length > 0 ? (
                    <div className="space-y-2 text-sm">
                        <p>{tView('dependenciesWarning')}</p>
                        <ul className="list-disc pl-5">
                            {formulas.map((formula) => (
                                <li key={formula.id}>{formula.name}</li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">{tView('noDependencies')}</p>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    {formulas === null && error && (
                        <Button type="button" variant="outline" onClick={onRetry}>
                            {tView('retry')}
                        </Button>
                    )}
                    <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
                        {tView('cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={pending || formulas === null}
                        onClick={onConfirm}
                    >
                        {pending ? tView('deleting') : tView('deleteProperty')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
