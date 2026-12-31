import { BookOpen, Carrot, Earth } from 'lucide-react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import type { CatalogLink } from './catalogNavigation';

export function CatalogIcon({ link, className }: { link: CatalogLink; className: string }) {
    const fallback = link.code === 'ingredients' ? Carrot : link.code === 'countries' ? Earth : BookOpen;
    return (
        <ArticleIcon
            article={link}
            fallbackIcon={fallback}
            className={`flex items-center justify-center ${className}`}
        />
    );
}
