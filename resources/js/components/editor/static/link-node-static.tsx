import { getLinkAttributes } from '@platejs/link';
import { cn } from 'cn';
import type { TLinkElement } from 'platejs';
import type { SlateElementProps } from 'platejs/static';
import { SlateElement } from 'platejs/static';
import { inlineSuggestionVariants } from '@/lib/suggestion';

export function LinkElementStatic(props: SlateElementProps<TLinkElement>) {
    return (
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
            }}
        >
            {props.children}
        </SlateElement>
    );
}
