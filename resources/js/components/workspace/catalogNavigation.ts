import type { SearchFilters } from './searchTypes';

export type CatalogLink = {
    workspace_id: number;
    workspace: string;
    slug: string;
    code: string;
    custom?: boolean;
    icon?: string | null;
    icon_type?: 'lucide' | 'emoji' | null;
    icon_color?: string | null;
    name: string;
};

export function searchCatalogs(links: CatalogLink[], query: string, filters: SearchFilters) {
    const term = query.trim().toLocaleLowerCase();
    if (term.length < 2 || filters.parent || filters.dateFrom || filters.dateTo) return [];
    return links.filter(
        (link) =>
            (filters.workspace === 'all' || filters.workspace === String(link.workspace_id)) &&
            link.name.toLocaleLowerCase().includes(term),
    );
}
