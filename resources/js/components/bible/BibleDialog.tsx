import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BibleForm, type BibleFormProps } from './BibleForm';

export function BibleDialog({ onSelect, onClose, ...props }: BibleFormProps & { onClose: () => void }) {
    const { t } = useTranslation('bible');
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('hint')}</DialogDescription>
                </DialogHeader>
                <BibleForm
                    {...props}
                    onSelect={(values, verses) => {
                        onSelect(values, verses);
                        onClose();
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}
