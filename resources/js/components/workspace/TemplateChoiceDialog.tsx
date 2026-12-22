import { usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageSearch } from '@/components/workspace/PageSearch';

export function TemplateChoiceDialog({
    open,
    onOpenChange,
    onChoose,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onChoose: (id: number | null) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const templates = (usePage().props.templates ?? []) as { id: number; title: string }[];
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('template.choose')}</DialogTitle>
                    <DialogDescription>{t('template.hint')}</DialogDescription>
                </DialogHeader>
                <PageSearch
                    label={t('template.search')}
                    placeholder={t('template.placeholder')}
                    options={[
                        { value: 'none', label: t('template.blank') },
                        ...templates.map((template) => ({
                            value: String(template.id),
                            label: template.title || t('navigation:unnamed'),
                        })),
                    ]}
                    onSelect={(value) => onChoose(value === 'none' ? null : Number(value))}
                />
            </DialogContent>
        </Dialog>
    );
}
