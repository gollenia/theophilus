import {
    BookOpen,
    Calculator,
    CalendarDays,
    CheckSquare,
    Hash,
    Link2,
    List,
    type LucideIcon,
    Mail,
    MapPin,
    Tags,
    Type,
} from 'lucide-react';
import type { PropertyType } from './types';

export const propertyTypes: Record<PropertyType, { label: string; icon: LucideIcon }> = {
    text: { label: 'Text', icon: Type },
    formula: { label: 'Formel', icon: Calculator },
    email: { label: 'E-Mail', icon: Mail },
    location: { label: 'Ort', icon: MapPin },
    bible_reference: { label: 'Bibelstelle', icon: BookOpen },
    number: { label: 'Zahl', icon: Hash },
    date: { label: 'Datum', icon: CalendarDays },
    boolean: { label: 'Checkbox', icon: CheckSquare },
    select: { label: 'Select', icon: List },
    multi_select: { label: 'Multi-Select (Tags)', icon: Tags },
    relation: { label: 'Verknüpfung', icon: Link2 },
};
