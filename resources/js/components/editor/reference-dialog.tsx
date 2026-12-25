import { usePage } from '@inertiajs/react';
import type { TElement, Value } from 'platejs';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { articleReferenceBlockUrl, articleReferencePrintUrl } from '@/components/editor/article-reference-routes';
import { parseArticleLink } from '@/components/editor/block-link';
import { type PropertyBlockData, PropertyBlockDataContext } from '@/components/editor/property-block';
import { StaticImageContext } from '@/components/editor/static/image-base-kit';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const StaticContent = lazy(() =>
    import('@/components/editor/static/presentation').then((module) => ({ default: module.StaticContent })),
);

export function ReferenceDialog({
    url,
    open,
    onOpenChange,
}: {
    url: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const { version } = usePage();
    const [result, setResult] = useState<{
        title: string;
        content: Value;
        properties: PropertyBlockData;
        workspace: string;
        article: number;
    } | null>(null);
    const [failed, setFailed] = useState(false);
    const reference = parseArticleLink(url);

    useEffect(() => {
        if (!open) return;
        const target = parseArticleLink(url);
        if (!target) return;
        const controller = new AbortController();
        setResult(null);
        setFailed(false);
        const requestUrl = target.block
            ? articleReferenceBlockUrl({ ...target, block: target.block })
            : articleReferencePrintUrl(target);
        const headers: Record<string, string> = target.block
            ? { Accept: 'application/json' }
            : {
                  Accept: 'text/html, application/xhtml+xml',
                  'X-Requested-With': 'XMLHttpRequest',
                  'X-Inertia': 'true',
                  'X-Inertia-Version': version ?? '',
              };
        fetch(requestUrl, { headers, signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data) => {
                if (target.block)
                    setResult({
                        title: data.title,
                        content: [data.block as TElement],
                        properties: null,
                        workspace: data.workspace,
                        article: data.article,
                    });
                else
                    setResult({
                        title: data.props.article.title,
                        content: data.props.content,
                        properties: data.props.propertyInspector ?? null,
                        workspace: data.props.workspace.slug,
                        article: data.props.article.id,
                    });
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [open, url, version]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
                <DialogTitle>{result?.title ?? (reference?.block ? tEditor('block') : tEditor('page'))}</DialogTitle>
                <DialogDescription>{tEditor(reference?.block ? 'previewBlock' : 'previewDocument')}</DialogDescription>
                {failed ? (
                    <p role="alert">{tEditor('contentAccessDenied')}</p>
                ) : result && reference ? (
                    <StaticImageContext.Provider
                        value={{ workspace: { slug: result.workspace }, article: { id: result.article } }}
                    >
                        <Suspense fallback={<p role="status">{tEditor('loadingContent')}</p>}>
                            <PropertyBlockDataContext.Provider
                                value={result.properties && { ...result.properties, workspace: result.workspace }}
                            >
                                <StaticContent value={result.content} />
                            </PropertyBlockDataContext.Provider>
                        </Suspense>
                    </StaticImageContext.Provider>
                ) : (
                    <p role="status">{tEditor('loadingContent')}</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
