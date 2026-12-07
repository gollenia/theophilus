import type { WorkspaceSummary } from '@/components/workspace/types';

export interface IconSelectorArticle {
    id: number;
    icon?: string | null;
    icon_type?: string | null;
    title: string;
}

export interface IconSelectorProps {
    article: IconSelectorArticle;
    workspace: Pick<WorkspaceSummary, 'slug'>;
}
