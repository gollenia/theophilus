import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function TableToolbar({ onAddProperty }: { onAddProperty: () => void }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={onAddProperty}>
                <Plus />
                Property hinzufügen
            </Button>
        </div>
    );
}
