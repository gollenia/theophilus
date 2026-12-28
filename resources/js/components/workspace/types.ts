export interface WorkspaceSummary {
    id: number;
    name: string;
    description?: string | null;
    slug: string;
    icon?: string | null;
    icon_type?: string | null;
    color?: string | null;
    role?: 'owner' | 'editor' | 'viewer' | null;
}

export interface ArticleTreeItem {
    id: number;
    resource_id: number;
    public_id?: string | null;
    type: 'article' | 'collection';
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    icon_color?: string | null;
    children: ArticleTreeItem[];
    default_template_id?: number | null;
}

export type FavoriteArticle = Pick<ArticleTreeItem, 'title' | 'icon' | 'icon_type' | 'icon_color'> & { id: number };
