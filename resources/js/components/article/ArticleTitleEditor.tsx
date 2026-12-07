import { router } from '@inertiajs/react';
import { type KeyboardEvent, useEffect, useState } from 'react';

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
    canEdit?: boolean;
}

export function ArticleTitleEditor({
    article,
    workspace,
    className = '',
    onTitleChange,
    canEdit = true,
}: ArticleTitleEditorProps) {
    const [savedTitle, setSavedTitle] = useState(article.title);

    useEffect(() => {
        setSavedTitle(article.title);
    }, [article.title]);

    function saveTitle(title: string, element: HTMLSpanElement): void {
        if (!title) {
            element.textContent = savedTitle;
            onTitleChange?.(savedTitle);

            return;
        }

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
        if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
        }
    }

    if (!canEdit) {
        return (
            <h1 className={`${className} text-2xl font-semibold tracking-tight`}>
                {article.title || 'Unbenannter Artikel'}
            </h1>
        );
    }

    return (
        <h1 className={className}>
            {/* biome-ignore lint/a11y/useSemanticElements: Contenteditable preserves the heading's inline editing and placeholder behavior. */}
            <span
                aria-label="Artikeltitel bearbeiten"
                className="block cursor-text text-2xl font-semibold tracking-tight outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground"
                contentEditable
                tabIndex={0}
                data-placeholder="Unbenannter Artikel"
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
