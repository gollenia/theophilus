import type { WorkspaceSummary } from '@/components/workspace/types';
import type { ChartSettings } from './chartData';
import type { textWidgetColors } from './textWidgetColors';

export type Widget = {
    id: string;
    type:
        | 'spacer'
        | 'divider'
        | 'heading'
        | 'text'
        | 'article'
        | 'recent'
        | 'newest'
        | 'collection_table'
        | 'chart'
        | 'hex_converter'
        | 'countdown'
        | 'bookmarks'
        | 'workspaces';
    x: number;
    y: number;
    w: number;
    h: number;
    grid_version?: number;
    show_border?: boolean;
    show_title?: boolean;
    title?: string | null;
    icon?: string | null;
    icon_type?: 'emoji' | 'lucide' | null;
    color?: keyof typeof textWidgetColors | null;
    text?: string | null;
    article_id?: number | null;
    collection_id?: number | null;
    property_ids?: number[];
    chart?: ChartSettings;
    countdown?: {
        source: 'collection' | 'google' | 'manual';
        property_id?: number | null;
        entry_id?: number | null;
        reference?: string | null;
        target_at?: string | null;
    };
    bookmarks?: Bookmark[];
};
export type Bookmark = {
    id: string;
    url: string;
    title: string | null;
    icon_type: 'favicon' | 'emoji' | 'lucide';
    icon: string | null;
};
export type Article = {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    cover_image_path?: string | null;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
    updated_at?: string | null;
    created_at?: string | null;
    visited_at?: string | null;
    workspace?: WorkspaceSummary;
};
