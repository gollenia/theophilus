import { Link, usePage } from '@inertiajs/react';
import i18n from 'i18next';
import { Settings2 } from 'lucide-react';
import { createSlatePlugin } from 'platejs';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverGradient } from '@/components/article/ArticleCoverImage';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { show as showArticle } from '@/routes/articles';
import { index as listChildPages } from '@/routes/articles/child-pages';
import { show as showCover } from '@/routes/articles/cover-image';
import { show as showIcon } from '@/routes/articles/icon';
import { BlockSettingsContext } from './block-settings-context';
import { childPageColumns } from './child-page-columns';

interface ChildArticle {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    summary: string | null;
    has_cover: boolean;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
    updated_at: string | null;
}

const gridColumns = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 @min-[24rem]:grid-cols-2',
    3: 'grid-cols-1 @min-[24rem]:grid-cols-2 @min-[32rem]:grid-cols-3',
    4: 'grid-cols-1 @min-[24rem]:grid-cols-2 @min-[40rem]:grid-cols-4',
};
function ChildPageCards({ element }: { element: Record<string, unknown> }) {
    const { sourceArticleId, columns, titleInImage } = element;
    const { t: tEditor } = useTranslation('editor');

    const { component, props } = usePage<{
        workspace?: WorkspaceSummary;
        article?: { id: number };
        childArticles?: ChildArticle[];
    }>();
    const workspace = props.workspace;
    const workspaceSlug = workspace?.slug;
    const source =
        typeof sourceArticleId === 'number' && Number.isSafeInteger(sourceArticleId) && sourceArticleId > 0
            ? sourceArticleId
            : null;
    const useCurrentPage = source === null || source === props.article?.id;
    const [result, setResult] = useState<{ key: string; children: ChildArticle[] | null } | null>(null);
    const key = workspace && source !== null ? `${workspace.id}:${source}` : '';

    useEffect(() => {
        if (useCurrentPage || !workspaceSlug || source === null) return;
        const controller = new AbortController();
        void fetch(listChildPages.url({ workspace: workspaceSlug, article: source }), {
            headers: { Accept: 'application/json' },
            signal: backgroundSignal(controller.signal),
        })
            .then((response) => {
                if (!response.ok) throw new Error(i18n.t('editor:childrenFailed'));
                return response.json() as Promise<{ children: ChildArticle[] }>;
            })
            .then((data) => {
                if (!controller.signal.aborted) setResult({ key, children: data.children });
            })
            .catch(() => {
                if (!controller.signal.aborted) setResult({ key, children: null });
            });
        return () => controller.abort();
    }, [key, source, useCurrentPage, workspaceSlug]);

    if (!workspace || (!useCurrentPage && result?.key === key && result.children === null)) {
        return <p className="text-sm text-muted-foreground">{tEditor('theSelectedPageIsUnavailable')}</p>;
    }
    if (!useCurrentPage && result?.key !== key) {
        return (
            <p data-print-loading className="text-sm text-muted-foreground">
                {tEditor('loadingSubpages')}
            </p>
        );
    }
    const children = useCurrentPage ? (props.childArticles ?? []) : (result?.children ?? []);

    if (children.length === 0) {
        return (
            <p className="rounded-lg border border-dashed border-neutral-300 p-4 dark:border-border text-sm text-muted-foreground">
                {tEditor('noSubpagesYet')}
            </p>
        );
    }

    return (
        <div className={`grid gap-4 ${gridColumns[childPageColumns(columns, children.length)]}`}>
            {children.map((child) => {
                const overlay = titleInImage === true && child.has_cover;
                const title = (
                    <div className="flex min-w-0 items-center gap-2">
                        <ArticleIcon
                            article={child}
                            uploadUrl={showIcon.url(
                                { workspace, article: child.id },
                                { query: { v: child.updated_at ?? '' } },
                            )}
                            className={
                                overlay
                                    ? 'size-5 shrink-0 object-contain'
                                    : 'size-5 shrink-0 object-contain text-muted-foreground'
                            }
                        />
                        <p
                            className={
                                overlay
                                    ? 'min-w-0 line-clamp-2 wrap-anywhere font-semibold'
                                    : 'min-w-0 truncate font-medium'
                            }
                        >
                            {child.title || tEditor('unnamed')}
                        </p>
                    </div>
                );
                return (
                    <Link
                        key={child.id}
                        href={showArticle({ workspace, article: child.id })}
                        only={articleNavigationProps(component, workspace.id, workspace.id)}
                        className="overflow-hidden rounded-lg border border-neutral-300 bg-card dark:border-border text-card-foreground transition-colors hover:bg-accent/50"
                    >
                        {child.has_cover && (
                            <div className="relative">
                                <CoverFocalImage
                                    alt=""
                                    className="aspect-video w-full object-cover"
                                    focusX={child.cover_focus_x}
                                    focusY={child.cover_focus_y}
                                    src={showCover.url(
                                        { workspace, article: child.id },
                                        { query: { size: 'card', v: child.updated_at ?? '' } },
                                    )}
                                />
                                {overlay && (
                                    <>
                                        <CoverGradient />
                                        <div className="absolute inset-x-0 bottom-0 p-3 text-white drop-shadow-sm">
                                            {title}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                        {(!overlay || child.summary) && (
                            <div className="space-y-1 p-4">
                                {!overlay && title}
                                {child.summary && (
                                    <p className="whitespace-pre-wrap wrap-anywhere text-sm text-muted-foreground">
                                        {child.summary}
                                    </p>
                                )}
                            </div>
                        )}
                    </Link>
                );
            })}
        </div>
    );
}

function ChildPagesElement(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selectBlock = useContext(BlockSettingsContext);
    const cards = <ChildPageCards element={props.element} />;
    return (
        <PlateElement {...props} className="@container my-3">
            <div contentEditable={false}>
                {readOnly ? (
                    cards
                ) : (
                    <BlockEditToolbar
                        actionLabel={tEditor('childPageSettings')}
                        actions={
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                className="size-7"
                                aria-label={tEditor('childPageSettings')}
                                title={tEditor('childPageSettings')}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                    const path = props.editor.api.findPath(props.element);
                                    if (path) props.editor.tf.select(path);
                                    selectBlock(props.element);
                                }}
                            >
                                <Settings2 />
                            </Button>
                        }
                    >
                        {cards}
                    </BlockEditToolbar>
                )}
            </div>
            {props.children}
        </PlateElement>
    );
}

function StaticChildPagesElement(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="@container my-3">
            <ChildPageCards element={props.element} />
            {props.children}
        </SlateElement>
    );
}

export const ChildPagesKit = [
    createPlatePlugin({ key: 'child_pages', node: { isElement: true, isVoid: true } }).withComponent(ChildPagesElement),
];
export const BaseChildPagesKit = [
    createSlatePlugin({ key: 'child_pages', node: { isElement: true, isVoid: true } }).withComponent(
        StaticChildPagesElement,
    ),
];
