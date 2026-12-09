import { usePage } from '@inertiajs/react';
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
    const templates = (usePage().props.templates ?? []) as { id: number; title: string }[];
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Vorlage auswählen</DialogTitle>
                    <DialogDescription>Wähle eine Vorlage oder beginne mit einem leeren Dokument.</DialogDescription>
                </DialogHeader>
                <PageSearch
                    label="Vorlagen suchen"
                    placeholder="Vorlagen suchen …"
                    options={[
                        { value: 'none', label: 'Leeres Dokument' },
                        ...templates.map((template) => ({
                            value: String(template.id),
                            label: template.title || 'Unbenannt',
                        })),
                    ]}
                    onSelect={(value) => onChoose(value === 'none' ? null : Number(value))}
                />
            </DialogContent>
        </Dialog>
    );
}
