import { useEffect, useRef, useState } from 'react';
import type { DocumentFont } from '@/components/article/documentFont';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { update as updateLayout } from '@/routes/articles/layout';

export type HeaderLayout = 'standard' | 'cover';

export function useArticleLayout(
    workspace: { slug: string },
    article: { id: number; title: string },
    document: {
        cover_original_size: boolean;
        full_width: boolean;
        header_layout: HeaderLayout;
        font_family: DocumentFont;
    } | null,
) {
    const activeArticleId = useRef(article.id);
    activeArticleId.current = article.id;
    const [coverOriginalSize, setCoverOriginalSize] = useState(document?.cover_original_size ?? false);
    const [coverSizeFailed, setCoverSizeFailed] = useState(false);
    const [fullWidth, setFullWidth] = useState(document?.full_width ?? false);
    const [headerLayout, setHeaderLayout] = useState<HeaderLayout>(document?.header_layout ?? 'standard');
    const [fontFamily, setFontFamily] = useState<DocumentFont>(document?.font_family ?? 'normal');
    const [savingLayout, setSavingLayout] = useState(false);
    const [layoutError, setLayoutError] = useState('');

    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset pending layout state when the active article or its title changes.
    useEffect(() => {
        setFullWidth(document?.full_width ?? false);
        setHeaderLayout(document?.header_layout ?? 'standard');
        setFontFamily(document?.font_family ?? 'normal');
        setSavingLayout(false);
        setLayoutError('');
    }, [article.id, article.title, document?.full_width, document?.header_layout, document?.font_family]);

    useEffect(() => {
        if (activeArticleId.current !== article.id) return;
        setCoverOriginalSize(document?.cover_original_size ?? false);
        setCoverSizeFailed(false);
    }, [article.id, document?.cover_original_size]);

    async function changeCoverOriginalSize(next: boolean) {
        const requestArticleId = article.id;
        const previous = coverOriginalSize;
        setCoverOriginalSize(next);
        setSavingLayout(true);
        setCoverSizeFailed(false);
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ cover_original_size: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setCoverOriginalSize(previous);
                setCoverSizeFailed(true);
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }

    async function changeFullWidth(next: boolean) {
        const requestArticleId = article.id;
        const previous = fullWidth;
        setFullWidth(next);
        setSavingLayout(true);
        setLayoutError('');
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ full_width: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setFullWidth(previous);
                setLayoutError('Die Dokumentbreite konnte nicht gespeichert werden.');
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }

    async function changeHeaderLayout(next: HeaderLayout) {
        if (next === headerLayout) return;
        const requestArticleId = article.id;
        const previous = headerLayout;
        setHeaderLayout(next);
        setSavingLayout(true);
        setLayoutError('');
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ header_layout: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setHeaderLayout(previous);
                setLayoutError('Das Header-Layout konnte nicht gespeichert werden.');
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }

    async function changeFontFamily(next: DocumentFont) {
        if (next === fontFamily) return;
        const requestArticleId = article.id;
        const previous = fontFamily;
        setFontFamily(next);
        setSavingLayout(true);
        setLayoutError('');
        try {
            const response = await fetch(updateLayout.url({ workspace, article }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ font_family: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeArticleId.current === requestArticleId) {
                setFontFamily(previous);
                setLayoutError('Die Schrift konnte nicht gespeichert werden.');
            }
        } finally {
            if (activeArticleId.current === requestArticleId) setSavingLayout(false);
        }
    }

    return {
        coverOriginalSize,
        changeCoverOriginalSize,
        coverSizeFailed,
        fullWidth,
        headerLayout,
        fontFamily,
        savingLayout,
        layoutError,
        changeFullWidth,
        changeHeaderLayout,
        changeFontFamily,
    };
}
