import { getLinkAttributes } from '@platejs/link';
import { cn } from 'cn';
import type { TLinkElement } from 'platejs';
import type { SlateElementProps } from 'platejs/static';
import { SlateElement } from 'platejs/static';
import { useState } from 'react';
import { parseArticleLink } from '@/components/editor/block-link';
import { ReferenceDialog } from '@/components/editor/reference-dialog';
import { useArticleLinkNavigation } from '@/components/editor/use-article-link-navigation';
import { inlineSuggestionVariants } from '@/lib/suggestion';

export function LinkElementStatic(props: SlateElementProps<TLinkElement>) {
    const [open, setOpen] = useState(false);
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const reference = parseArticleLink(url);
    const modal = props.element.openInModal === true && reference;
    const navigateToArticle = useArticleLinkNavigation();
    return (
        <>
            <SlateElement
                {...props}
                as="a"
                className={cn(
                    'cursor-pointer text-primary underline decoration-primary underline-offset-4',
                    inlineSuggestionVariants(),
                )}
                attributes={{
                    ...props.attributes,
                    ...getLinkAttributes(props.editor, props.element),
                    onClick: (event) => {
                        if (
                            reference &&
                            event.button === 0 &&
                            event.currentTarget.target !== '_blank' &&
                            !event.metaKey &&
                            !event.ctrlKey &&
                            !event.shiftKey &&
                            !event.altKey
                        ) {
                            event.preventDefault();
                            if (modal) setOpen(true);
                            else void navigateToArticle(url, reference.block);
                        }
                    },
                }}
            >
                {props.children}
            </SlateElement>
            {modal && <ReferenceDialog url={url} open={open} onOpenChange={setOpen} />}
        </>
    );
}
