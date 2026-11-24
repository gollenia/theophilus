import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SortRulesPopover } from './SortRulesPopover';
import type { CollectionProperty, SortRule } from './types';

export function TableToolbar({ properties, sorts, onCreateEntry, onAddProperty, onSortsChange }: { properties: CollectionProperty[]; sorts: SortRule[]; onCreateEntry: () => void; onAddProperty: () => void; onSortsChange: (sorts: SortRule[]) => void }) {
    return <div className="flex flex-wrap items-center gap-2"><Button size="sm" onClick={onCreateEntry}><Plus />Neuer Eintrag</Button><Button size="sm" variant="outline" onClick={onAddProperty}><Plus />Property hinzufügen</Button><SortRulesPopover properties={properties} sorts={sorts} onChange={onSortsChange} /></div>;
}
