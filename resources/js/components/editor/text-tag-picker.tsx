import { Tag } from 'lucide-react';
import { useEditorRef, useEditorSelector } from 'platejs/react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorPicker } from '@/components/ui/color-picker';

export function TextTagPicker() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const currentColor = useEditorSelector((currentEditor) => currentEditor.api.marks()?.tagColor, []);
    const [open, setOpen] = useState(false);
    const id = useId();

    function setTag(color: string | null) {
        if (color === null) editor.tf.removeMark('tagColor');
        else editor.tf.addMarks({ tagColor: color });
        setOpen(false);
        editor.tf.focus();
    }

    return (
        <div className="relative">
            <button
                type="button"
                aria-label={tEditor('tag')}
                title={tEditor('tag')}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                className="rounded p-2 hover:bg-accent"
                onClick={() => setOpen(!open)}
            >
                <Tag aria-hidden="true" className="size-4" />
            </button>
            {open && (
                <div
                    id={id}
                    className="absolute top-full right-0 z-50 mt-2 w-fit rounded-md border bg-popover p-2 text-popover-foreground shadow-md"
                >
                    <button
                        type="button"
                        className="mb-2 w-full rounded px-2 py-1 text-left text-sm hover:bg-accent"
                        onClick={() => setTag(null)}
                    >
                        {tEditor('removeTag')}
                    </button>
                    <ColorPicker
                        inline
                        label={tEditor('tagColor')}
                        value={typeof currentColor === 'string' ? currentColor : null}
                        onChange={(color) => setTag(color ?? 'default')}
                    />
                </div>
            )}
        </div>
    );
}
