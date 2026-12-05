import type { ChartSettings } from './chartData';

export type Widget = {
    id: string;
    type: 'text' | 'article' | 'recent' | 'newest' | 'collection_table' | 'chart';
    x: number;
    y: number;
    w: number;
    h: number;
    grid_version?: number;
    title?: string | null;
    icon?: string | null;
    icon_type?: 'emoji' | 'lucide' | null;
    color?: 'default' | 'amber' | 'blue' | 'green' | 'rose' | 'violet' | null;
    text?: string | null;
    article_id?: number | null;
    collection_id?: number | null;
    property_ids?: number[];
    chart?: ChartSettings;
};
export type Article = {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    cover_image_path?: string | null;
    updated_at?: string | null;
    created_at?: string | null;
    visited_at?: string | null;
};
