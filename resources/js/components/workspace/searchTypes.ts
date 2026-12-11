export interface SearchResult {
    article_id: number;
    public_id: string;
    title: string;
    heading_path: string | null;
    excerpt: string;
    block_id: string | null;
    workspace_id: number;
    workspace_name: string | null;
    translation?: string | null;
    icon?: string | null;
    icon_type?: string | null;
    icon_url?: string | null;
    cover_url?: string | null;
    cover_focus_x?: number;
    cover_focus_y?: number;
    preview?: string;
}

export type SearchFilters = {
    titleOnly: boolean;
    workspace: string;
    parent: { id: number; title: string } | null;
    dateField: 'created' | 'edited';
    dateFrom: string;
    dateTo: string;
};
