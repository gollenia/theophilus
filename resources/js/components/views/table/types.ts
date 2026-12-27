import type { FormulaPreview } from './formulaPreview';
import type { RepeaterField, RepeaterPreview } from './repeater';
export type PropertyType =
    | 'catalog'
    | 'repeater'
    | 'created_time'
    | 'last_edited_time'
    | 'word_count'
    | 'reading_time'
    | 'text'
    | 'number'
    | 'date'
    | 'historical_date'
    | 'boolean'
    | 'select'
    | 'status'
    | 'tags'
    | 'multi_select'
    | 'relation'
    | 'email'
    | 'url'
    | 'rating'
    | 'duration'
    | 'person'
    | 'location'
    | 'bible_reference'
    | 'formula';

export interface PropertyOption {
    id: number;
    label: string;
    color?: string | null;
    position: number;
    status_group?: 'todo' | 'in_progress' | 'done' | null;
    is_default?: boolean;
}
export interface CollectionProperty {
    id: number;
    name: string;
    type: PropertyType;
    options: PropertyOption[];
    formula?: { expression: string; preview?: FormulaPreview } | null;
    filter_targets?: { id: number; title: string }[];
    people?: { id: number; name: string }[];
    catalog?: import('../../catalogs/catalog').Catalog;
    configuration?: {
        catalog_id?: string;
        multiple?: boolean;
        fields?: RepeaterField[];
        preview?: RepeaterPreview;
        show_in_calendar?: boolean;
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
    updated_at?: string | null;
    revision?: number;
    latitude?: string | number | null;
    longitude?: string | number | null;
    property_id: number;
    value_user_id?: number | null;
    person?: { id: number; name: string } | null;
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
    tag_ids?: number[];
    public_id?: string | null;
    document?: { content: import('platejs').Value; updated_at: string | null } | null;
    document_statistics?: { wordCount: number; readingMinutes: number };
    formula_results?: Record<number, { value: string | number | boolean | null; error: string | null }>;
    outgoing_relations: ArticleRelation[];
    created_at?: string | null;
    cover_image_path?: string | null;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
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
