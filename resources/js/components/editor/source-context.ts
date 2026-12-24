import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { createContext } from 'react';

export const SourceContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

export function isSourceBlock(type: unknown) {
    return type === 'equation' || type === 'inline_equation' || type === 'mermaid' || type === 'music';
}
