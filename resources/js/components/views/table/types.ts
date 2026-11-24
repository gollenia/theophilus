export type PropertyType = 'text' | 'number' | 'date' | 'boolean' | 'select';

export interface PropertyOption { id: number; label: string; position: number }
export interface CollectionProperty { id: number; name: string; type: PropertyType; options: PropertyOption[]; configuration?: { icon?: string; icon_type?: 'emoji' | 'lucide' } | null }
export interface PropertyValue { property_id: number; value_text: string | null; value_number: number | null; value_boolean: boolean | null; value_date: string | null; options: PropertyOption[] }
export interface CollectionEntry { id: number; title: string; property_values: PropertyValue[] }
export interface SortRule { property_id: number; direction: 'asc' | 'desc' }
