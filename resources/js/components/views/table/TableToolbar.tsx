import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function TableToolbar({ onAddProperty }: { onAddProperty: () => void }) {
    const { t: tView } = useTranslation('collections');

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={onAddProperty}>
                <Plus />
                {tView('addProperty')}
            </Button>
        </div>
    );
}
