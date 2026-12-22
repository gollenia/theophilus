import { router } from '@inertiajs/react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WorkspaceSummary } from '@/components/workspace/types';
import { update as updateArticle } from '@/routes/articles';

interface ArticleTitleEditorProps {
    article: {
        id: number;
        title: string;
    };
    workspace: WorkspaceSummary;
    className?: string;
    onTitleChange?: (title: string) => void;
    onEnter?: () => void;
    canEdit?: boolean;
}

export function ArticleTitleEditor({
    article,
    workspace,
    className = '',
    onTitleChange,
    onEnter,
    canEdit = true,
}: ArticleTitleEditorProps) {
    const { t: tEditor } = useTranslation('editor');

    const [savedTitle, setSavedTitle] = useState(article.title);
    const titleRef = useRef<HTMLSpanElement>(null);
    const initiallyUntitled = useRef(!article.title);
    useEffect(() => {
        if (initiallyUntitled.current && canEdit) titleRef.current?.focus();
    }, [canEdit]);

    useEffect(() => {
        setSavedTitle(article.title);
    }, [article.title]);

    function saveTitle(title: string, element: HTMLSpanElement): void {
        if (title === savedTitle) {
            return;
        }

        setSavedTitle(title);
        router.put(
            updateArticle({ workspace, article }),
            { title },
            {
                onError: () => {
                    element.textContent = savedTitle;
                    setSavedTitle(savedTitle);
                    onTitleChange?.(savedTitle);
                },
                preserveScroll: true,
            },
        );
    }

    function handleKeyDown(event: KeyboardEvent<HTMLSpanElement>): void {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
            event.preventDefault();
            event.currentTarget.blur();
            onEnter?.();
        }
    }

    if (!canEdit) {
        return (
            <h1 className={`${className} text-2xl font-semibold tracking-tight`}>
                {article.title || tEditor('untitledArticle')}
            </h1>
        );
    }

    return (
        <h1 className={className}>
            {/* biome-ignore lint/a11y/useSemanticElements: Contenteditable preserves the heading's inline editing and placeholder behavior. */}
            <span
                ref={titleRef}
                aria-label={tEditor('editArticleTitle')}
                className="block cursor-text text-2xl font-semibold tracking-tight outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground"
                contentEditable
                tabIndex={0}
                data-placeholder="Ohne Titel"
                onBlur={(event) => saveTitle(event.currentTarget.textContent?.trim() ?? '', event.currentTarget)}
                onInput={(event) => onTitleChange?.(event.currentTarget.textContent ?? '')}
                onKeyDown={handleKeyDown}
                role="textbox"
                suppressContentEditableWarning
            >
                {article.title}
            </span>
        </h1>
    );
}
