import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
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

type ConfirmDialogProps = {
    title: string;
    description: ReactNode;
    confirmLabel: string;
    onCancel: () => void;
    onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({ title, description, confirmLabel, onCancel, onConfirm }: ConfirmDialogProps) {
    const { t } = useTranslation('common');
    const [busy, setBusy] = useState(false);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) onCancel();
            }}
        >
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="wrap-anywhere">{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
                        {t('cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={busy}
                        onClick={async () => {
                            setBusy(true);
                            try {
                                await onConfirm();
                            } finally {
                                setBusy(false);
                            }
                        }}
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

type Confirmation = {
    description: string;
    label?: string;
    resolve: (accepted: boolean) => void;
};
const ConfirmationContext = createContext<((request: Confirmation) => () => void) | null>(null);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
    const { t } = useTranslation('common');
    const [request, setRequest] = useState<Confirmation | null>(null);
    const active = useRef<Confirmation | null>(null);
    const finish = useCallback((current: Confirmation, accepted: boolean) => {
        if (active.current !== current) return;
        active.current = null;
        setRequest(null);
        current.resolve(accepted);
    }, []);
    const show = useCallback(
        (next: Confirmation) => {
            if (active.current) {
                next.resolve(false);
                return () => {};
            }
            active.current = next;
            setRequest(next);
            return () => finish(next, false);
        },
        [finish],
    );
    return (
        <ConfirmationContext.Provider value={show}>
            {children}
            {request && (
                <ConfirmDialog
                    title={request.label ?? t('delete')}
                    description={request.description}
                    confirmLabel={request.label ?? t('delete')}
                    onCancel={() => finish(request, false)}
                    onConfirm={() => finish(request, true)}
                />
            )}
        </ConfirmationContext.Provider>
    );
}

export function useConfirmation() {
    const show = useContext(ConfirmationContext);
    const cancel = useRef<(() => void) | null>(null);
    useEffect(() => () => cancel.current?.(), []);
    return useCallback(
        (description: string, label?: string) => {
            if (!show) throw new Error('Missing ConfirmationProvider');
            if (cancel.current) return Promise.resolve(false);
            return new Promise<boolean>((resolve) => {
                cancel.current = show({ description, label, resolve });
            }).finally(() => {
                cancel.current = null;
            });
        },
        [show],
    );
}
