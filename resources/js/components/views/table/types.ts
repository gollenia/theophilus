export type PropertyType =
    | 'text'
    | 'number'
    | 'date'
    | 'boolean'
    | 'select'
    | 'multi_select'
    | 'relation'
    | 'email'
    | 'location'
    | 'bible_reference'
    | 'formula';

export interface PropertyOption {
    id: number;
    label: string;
    color?: string | null;
    position: number;
}
export interface CollectionProperty {
    id: number;
    name: string;
    type: PropertyType;
    options: PropertyOption[];
    formula?: { expression: string } | null;
    configuration?: {
        decimal_places?: number;
        unit?: string | null;
        icon?: string;
        icon_type?: 'emoji' | 'lucide';
    } | null;
}
export interface LocationValue {
    label: string;
    latitude: number;
    longitude: number;
}
export interface PropertyValue {
    revision?: number;
    latitude?: string | number | null;
    longitude?: string | number | null;
    property_id: number;
    value_text: string | null;
    value_number: number | string | null;
    value_boolean: boolean | null;
    value_date: string | null;
    options: PropertyOption[];
}
export interface ArticleRelation {
    property_id: number;
    target_article_id: number;
    target_article: { id: number; title: string } | null;
}
export interface CollectionEntry {
    formula_results?: Record<number, { value: string | number | boolean | null; error: string | null }>;
    outgoing_relations: ArticleRelation[];
    created_at?: string | null;
    cover_image_path?: string | null;
    updated_at?: string | null;
    icon?: string | null;
    icon_type?: string | null;
    id: number;
    title: string;
    property_values: PropertyValue[];
}
export interface SortRule {
    property_id: number;
    direction: 'asc' | 'desc';
}
