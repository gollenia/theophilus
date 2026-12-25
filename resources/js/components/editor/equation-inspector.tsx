import { Paintbrush } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { equationFont } from './equation-mode';
import type { SourceInspectorProps } from './source-registry';

export default function EquationInspector({ source, canEdit, onChange }: SourceInspectorProps) {
    const { t } = useTranslation('editor');
    const id = useId();
    const { editor, element } = source;
    const fonts = {
        classic: t('equationFontClassic'),
        sans: t('equationFontSans'),
        mono: t('equationFontMono'),
    };

    // Editing the source replaces the node. Inline equations may have no ID.
    const target = useRef<ReturnType<typeof editor.api.pathRef> | null>(null);
    useLayoutEffect(() => {
        const path = editor.api.findPath(element);
        if (!path) return;
        const ref = editor.api.pathRef(path);
        target.current = ref;
        return () => {
            ref.unref();
            target.current = null;
        };
    }, [editor, element]);

    function changeFont(value: string | null) {
        const at = target.current?.current;
        if (!at || !value || !canEdit || editor.api.isReadOnly()) return;
        const node = editor.api.node<TElement>(at)?.[0];
        if (!node || node.type !== element.type || node.id !== element.id) return;
        editor.tf.setNodes({ equationFont: equationFont(value) }, { at });
        const updated = editor.api.node<TElement>(at);
        if (updated) onChange({ editor, element: updated[0] });
    }

    return (
        <InspectorSection title={t('design')} icon={<Paintbrush />}>
            <Field className="gap-2">
                <FieldLabel htmlFor={id}>{t('font')}</FieldLabel>
                <Select
                    items={fonts}
                    value={equationFont(element.equationFont)}
                    disabled={!canEdit}
                    onValueChange={changeFont}
                >
                    <SelectTrigger id={id} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(fonts).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </Field>
        </InspectorSection>
    );
}
