import { FontColorPlugin } from '@platejs/basic-styles/react';
import { ALargeSmall } from 'lucide-react';
import { useEditorRef } from 'platejs/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { annotationColors } from '@/components/editor/annotations';

export function TextColorPicker() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const [open, setOpen] = useState(false);
    const pickerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        function closeOnEscape(event: KeyboardEvent) {
            if (event.key === 'Escape' && pickerRef.current?.contains(document.activeElement)) {
                setOpen(false);
                triggerRef.current?.focus();
            }
        }
        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [open]);

    function setColor(color: string | null) {
        if (color) {
            editor.getTransforms(FontColorPlugin).color.addMark(color);
        } else {
            editor.tf.removeMark('color');
        }
        setOpen(false);
        editor.tf.focus();
    }

    return (
        <div ref={pickerRef} className="relative">
            <button
                ref={triggerRef}
                type="button"
                aria-label={tEditor('textColor')}
                title={tEditor('textColor')}
                aria-expanded={open}
                aria-controls={open ? 'editor-text-colors' : undefined}
                className="rounded p-2 hover:bg-accent"
                onClick={() => setOpen(!open)}
            >
                <ALargeSmall aria-hidden="true" className="size-4" />
            </button>
            {open && (
                <fieldset
                    id="editor-text-colors"
                    aria-label={tEditor('chooseTextColor')}
                    className="absolute right-0 top-full z-50 mt-2 w-44 rounded-md border bg-popover p-2 text-popover-foreground shadow-md"
                >
                    <button
                        type="button"
                        className="w-full rounded px-2 py-1 text-left text-sm hover:bg-accent"
                        onClick={() => setColor(null)}
                    >
                        {tEditor('defaultColor')}
                    </button>
                    <div className="mt-1 grid grid-cols-3 gap-1">
                        {Object.keys(annotationColors).map((name) => (
                            <button
                                key={name}
                                type="button"
                                aria-label={name}
                                title={name}
                                className="flex size-10 items-center justify-center rounded hover:bg-accent"
                                onClick={() => setColor(`var(--editor-text-${name})`)}
                            >
                                <span
                                    aria-hidden="true"
                                    className="size-5 rounded-full border border-foreground/10"
                                    style={{ backgroundColor: `var(--editor-text-${name})` }}
                                />
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}
        </div>
    );
}
