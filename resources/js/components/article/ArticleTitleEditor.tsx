import { router } from '@inertiajs/react';
import { useEffect, useState, type KeyboardEvent } from 'react';

import type { WorkspaceSummary } from '@/components/workspace/types';
import { update as updateArticle } from '@/routes/articles';

interface ArticleTitleEditorProps {
    article: {
        id: number;
        title: string;
    };
    workspace: WorkspaceSummary;
    className?: string;
}

export function ArticleTitleEditor({ article, workspace, className = '' }: ArticleTitleEditorProps) {
    const [savedTitle, setSavedTitle] = useState(article.title);

    useEffect(() => {
        setSavedTitle(article.title);
    }, [article.title]);

    function saveTitle(title: string, element: HTMLHeadingElement): void {
        if (!title) {
            element.textContent = savedTitle;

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
                },
                preserveScroll: true,
            },
        );
    }

    function handleKeyDown(event: KeyboardEvent<HTMLHeadingElement>): void {
        if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
        }
    }

    return (
        <h1
            aria-label="Artikeltitel bearbeiten"
            className={`cursor-text text-2xl font-semibold tracking-tight outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground ${className}`}
            contentEditable
            data-placeholder="Unbenannter Artikel"
            onBlur={(event) => saveTitle(event.currentTarget.textContent?.trim() ?? '', event.currentTarget)}
            onKeyDown={handleKeyDown}
            role="textbox"
            suppressContentEditableWarning
        >
            {article.title}
        </h1>
    );
}
