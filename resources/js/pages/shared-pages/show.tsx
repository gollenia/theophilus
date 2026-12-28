import { Head } from '@inertiajs/react';
import type { Value } from 'platejs';
import { useTranslation } from 'react-i18next';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import type { Annotation } from '@/components/editor/annotations';
import {
    type PropertyBlockData,
    PropertyBlockDataContext,
    SharedPropertyList,
} from '@/components/editor/property-block';
import { StaticAnnotationsContext } from '@/components/editor/static/annotation-base-kit';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { StaticContent } from '@/components/editor/static/presentation';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { InspectorSection } from '@/components/ui/inspector-section';
import { icon, image } from '@/routes/shared-pages';

export default function SharedPage({
    sharedProperties,
    token,
    article,
    content,
    fontFamily,
    annotations,
}: {
    sharedProperties: PropertyBlockData;
    token: string;
    article: {
        title: string;
        icon: string | null;
        icon_type: string | null;
        cover_media_id: number | null;
        cover_focus_x: number | null;
        cover_focus_y: number | null;
    };
    content: Value;
    fontFamily: DocumentFont;
    annotations: Annotation[];
}) {
    const { t: tEditor } = useTranslation('editor');
    const { t: tLib } = useTranslation('library');

    return (
        <main
            className={`mx-auto ${annotations.length ? 'max-w-5xl' : 'max-w-3xl'} px-6 py-12 sm:px-10 ${documentFontClasses[fontFamily] ?? ''}`}
        >
            <Head title={article.title || tLib('document')} />
            {article.cover_media_id && (
                <img
                    className="mb-8 h-48 w-full rounded-lg object-cover sm:h-60"
                    src={image.url({ token, mediaAsset: article.cover_media_id })}
                    style={{ objectPosition: `${article.cover_focus_x ?? 50}% ${article.cover_focus_y ?? 50}%` }}
                    alt=""
                />
            )}
            <p className="mb-6 text-xs text-muted-foreground">{tLib('shared')}</p>
            <div className="mb-8 flex items-center gap-3">
                {article.icon_type && (
                    <ArticleIcon article={article} uploadUrl={icon.url(token)} className="size-10 shrink-0" />
                )}
                <h1 className="min-w-0 break-words text-3xl font-semibold">{article.title || tLib('untitled')}</h1>
            </div>
            <PropertyBlockDataContext.Provider
                value={
                    sharedProperties && {
                        ...sharedProperties,
                        entry: { ...sharedProperties.entry, document: { content, updated_at: null } },
                    }
                }
            >
                {sharedProperties?.showProperties && (
                    <div className="mb-6">
                        <InspectorSection title={tEditor('properties')} defaultOpen={false}>
                            <SharedPropertyList />
                        </InspectorSection>
                    </div>
                )}
                <StaticImageContext.Provider
                    value={{ workspace: { slug: '' }, article: { id: 0 }, publicToken: token }}
                >
                    <StaticAnnotationsContext.Provider value={annotations}>
                        <StaticContent value={content} />
                    </StaticAnnotationsContext.Provider>
                </StaticImageContext.Provider>
            </PropertyBlockDataContext.Provider>
        </main>
    );
}
