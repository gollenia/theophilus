import { getLinkAttributes } from '@platejs/link';
import { cn } from 'cn';
import type { TLinkElement } from 'platejs';
import type { SlateElementProps } from 'platejs/static';
import { SlateElement } from 'platejs/static';
import { useState } from 'react';
import { parseArticleLink } from '@/components/editor/block-link';
import { ReferenceDialog } from '@/components/editor/reference-dialog';
import { inlineSuggestionVariants } from '@/lib/suggestion';

export function LinkElementStatic(props: SlateElementProps<TLinkElement>) {
    const [open, setOpen] = useState(false);
    const url = typeof props.element.url === 'string' ? props.element.url : '';
    const modal = props.element.openInModal === true && parseArticleLink(url);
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
                            modal &&
                            event.button === 0 &&
                            !event.metaKey &&
                            !event.ctrlKey &&
                            !event.shiftKey &&
                            !event.altKey
                        ) {
                            event.preventDefault();
                            setOpen(true);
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
