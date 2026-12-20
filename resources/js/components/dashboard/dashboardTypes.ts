import type { BibleReference } from '@/components/bible/bible-api';
import type { MapStyle } from '@/components/map/mapStyles';
import type { WorkspaceSummary } from '@/components/workspace/types';
import type { ChartSettings } from './widgets/chart/chartData';
import type { ChartFilter } from './widgets/chart/chartFilters';
import type { MetricSettings } from './widgets/metric/metric';
import type { textWidgetColors } from './widgets/text/textWidgetColors';

export type Widget = {
    id: string;
    type:
        | 'spacer'
        | 'divider'
        | 'heading'
        | 'greeting_heading'
        | 'text'
        | 'article'
        | 'recent'
        | 'newest'
        | 'collection_table'
        | 'metric'
        | 'map'
        | 'chart'
        | 'hex_converter'
        | 'countdown'
        | 'bible'
        | 'weather'
        | 'mini_calendar'
        | 'tasks'
        | 'task_kanban'
        | 'clock'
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
    metric?: MetricSettings;
    map?: { property_id: number; style?: MapStyle; filters?: ChartFilter[] };
    chart?: ChartSettings;
    countdown?: {
        source: 'collection' | 'google' | 'manual';
        property_id?: number | null;
        entry_id?: number | null;
        reference?: string | null;
        target_at?: string | null;
    };
    bible?: { mode: 'fixed' | 'daily'; translation?: string; reference?: BibleReference; show_original?: boolean };
    weather?: { mode: 'today' | 'forecast'; location?: WeatherLocation | null };
    greeting?: { show_name: boolean };
    bookmarks?: Bookmark[];
};
export type WeatherLocation = { name: string; latitude: number; longitude: number; region?: string; country?: string };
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
