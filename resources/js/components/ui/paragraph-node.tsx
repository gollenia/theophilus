'use client';

import { cn } from 'cn';

import type { PlateElementProps } from 'platejs/react';

import { PlateElement } from 'platejs/react';

export function ParagraphElement(props: PlateElementProps) {
    return (
        <PlateElement {...props} className={cn('m-0 px-0 py-1')}>
            {props.children}
        </PlateElement>
    );
}
