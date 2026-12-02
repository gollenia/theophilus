import {
    CalendarDays,
    Calculator,
    CheckSquare,
    Hash,
    Link2,
    List,
    Mail,
    MapPin,
    Tags,
    Type,
    type LucideIcon,
} from 'lucide-react';
import type { PropertyType } from './types';

export const propertyTypes: Record<PropertyType, { label: string; icon: LucideIcon }> = {
    text: { label: 'Text', icon: Type },
    formula: { label: 'Formel', icon: Calculator },
    email: { label: 'E-Mail', icon: Mail },
    location: { label: 'Ort', icon: MapPin },
    number: { label: 'Zahl', icon: Hash },
    date: { label: 'Datum', icon: CalendarDays },
    boolean: { label: 'Checkbox', icon: CheckSquare },
    select: { label: 'Select', icon: List },
    multi_select: { label: 'Multi-Select (Tags)', icon: Tags },
    relation: { label: 'Verknüpfung', icon: Link2 },
};
