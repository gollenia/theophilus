export type PropertyType = 'text' | 'number' | 'date' | 'boolean' | 'select' | 'multi_select' | 'relation' | 'email' | 'location';

export interface PropertyOption { id: number; label: string; color?: string | null; position: number }
export interface CollectionProperty { id: number; name: string; type: PropertyType; options: PropertyOption[]; configuration?: { icon?: string; icon_type?: 'emoji' | 'lucide' } | null }
export interface LocationValue { label: string; latitude: number; longitude: number }
export interface PropertyValue { latitude?: string | number | null; longitude?: string | number | null; property_id: number; value_text: string | null; value_number: number | null; value_boolean: boolean | null; value_date: string | null; options: PropertyOption[] }
export interface ArticleRelation { property_id: number; target_article_id: number; target_article: { id: number; title: string } | null }
export interface CollectionEntry { outgoing_relations: ArticleRelation[]; id: number; title: string; property_values: PropertyValue[] }
export interface SortRule { property_id: number; direction: 'asc' | 'desc' }
