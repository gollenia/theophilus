import { usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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
                <div className="grid max-h-80 gap-1 overflow-y-auto">
                    <Button variant="ghost" className="justify-start" onClick={() => onChoose(null)}>
                        Leeres Dokument
                    </Button>
                    {templates.map((template) => (
                        <Button
                            key={template.id}
                            variant="ghost"
                            className="justify-start"
                            onClick={() => onChoose(template.id)}
                        >
                            {template.title || 'Unbenannt'}
                        </Button>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
