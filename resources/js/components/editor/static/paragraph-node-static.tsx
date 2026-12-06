import { cn } from 'cn';
import { KEYS } from 'platejs';

import type { SlateElementProps } from 'platejs/static';

import { SlateElement } from 'platejs/static';

export function ParagraphElementStatic(props: SlateElementProps) {
    return (
        <SlateElement
            {...props}
            className={cn(
                'm-0 px-0',
                props.element.listStyleType && props.element.listStyleType !== KEYS.listTodo ? 'py-0' : 'py-1',
            )}
        >
            {props.children}
        </SlateElement>
    );
}
