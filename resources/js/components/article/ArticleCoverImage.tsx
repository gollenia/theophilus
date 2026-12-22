import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import { show } from '@/routes/articles/cover-image';

export type CoverArticle = {
    id: number;
    title: string;
    cover_image_path?: string | null;
    cover_media_id?: number | null;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
    updated_at?: string | null;
};

export function ArticleCoverImage({
    article,
    workspace,
    variant = 'standard',
    children,
}: {
    article: CoverArticle;
    workspace: { slug: string };
    variant?: 'standard' | 'cover';
    children?: ReactNode;
}) {
    const { t: tEditor } = useTranslation('editor');

    if (variant === 'standard' && !article.cover_image_path) return null;
    return (
        <div
            className={
                variant === 'cover'
                    ? 'relative flex min-h-80 flex-col justify-end overflow-hidden bg-slate-800 text-white'
                    : 'relative mb-6'
            }
        >
            {article.cover_image_path && (
                <CoverFocalImage
                    alt={article.title ? tEditor('imageFor', { title: article.title }) : tEditor('entryImage')}
                    focusX={article.cover_focus_x}
                    focusY={article.cover_focus_y}
                    className={
                        variant === 'cover'
                            ? 'absolute inset-0 h-full w-full object-cover'
                            : 'max-h-80 w-full rounded-lg object-cover'
                    }
                    src={show.url(
                        { workspace, article },
                        { query: { size: 'cover', v: article.cover_media_id ?? article.updated_at ?? '' } },
                    )}
                />
            )}
            {variant === 'cover' && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"
                />
            )}
            {children && <div className="relative z-10">{children}</div>}
        </div>
    );
}
