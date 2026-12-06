'use client';

import { cn } from 'cn';
import { KEYS } from 'platejs';

import type { PlateElementProps } from 'platejs/react';

import { PlateElement } from 'platejs/react';

export function ParagraphElement(props: PlateElementProps) {
    return (
        <PlateElement
            {...props}
            className={cn(
                'm-0 px-0',
                props.element.listStyleType && props.element.listStyleType !== KEYS.listTodo ? 'py-0' : 'py-1',
            )}
        >
            {props.children}
        </PlateElement>
    );
}
