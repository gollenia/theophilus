'use client';

import { useBlockSelected } from '@platejs/selection/react';
import { PlateElement, type PlateElementProps, useFocused, useReadOnly, useSelected } from 'platejs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function BlockquoteElement(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selected = useSelected();
    const blockSelected = useBlockSelected();
    const focused = useFocused();
    const [editingAuthor, setEditingAuthor] = useState(false);
    const author = typeof props.element.author === 'string' ? props.element.author : '';
    const showAuthor = author.trim() !== '' || (!readOnly && ((selected && focused) || blockSelected || editingAuthor));

    return (
        <PlateElement as="blockquote" className="my-1 border-l-2 pl-6 italic" {...props}>
            {props.children}
            {showAuthor && (
                <footer
                    contentEditable={false}
                    className="mt-2 flex items-baseline gap-1 text-sm not-italic text-muted-foreground"
                >
                    <span aria-hidden="true">—</span>
                    {readOnly ? (
                        author
                    ) : (
                        <input
                            type="text"
                            aria-label={tEditor('quoteAuthor')}
                            placeholder={tEditor('addAuthor')}
                            value={author}
                            className="min-w-0 max-w-80 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/70"
                            onPointerDown={() => setEditingAuthor(true)}
                            onFocus={() => setEditingAuthor(true)}
                            onBlur={() => setEditingAuthor(false)}
                            onKeyDown={(event) => {
                                event.stopPropagation();
                                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    event.currentTarget.blur();
                                    props.editor.tf.focus();
                                }
                            }}
                            onChange={(event) => {
                                const path = props.editor.api.findPath(props.element);
                                if (path) props.editor.tf.setNodes({ author: event.target.value }, { at: path });
                            }}
                        />
                    )}
                </footer>
            )}
        </PlateElement>
    );
}
