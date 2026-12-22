import { Sigma as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Textarea } from '@/components/ui/textarea';

export function EquationInspector({
    equation,
    canEdit,
    onChange,
}: {
    equation: SelectedTable;
    canEdit: boolean;
    onChange: (equation: SelectedTable | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const inputId = useId();
    const { editor, element } = equation;
    function update(value: string) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        editor.tf.setNodes({ texExpression: value }, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    return (
        <InspectorSection title={tEditor('equation')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                <Field className="gap-2">
                    <FieldLabel htmlFor={inputId}>{tEditor('equationLatex')}</FieldLabel>
                    <Textarea
                        id={inputId}
                        value={String(element.texExpression ?? '')}
                        disabled={!canEdit}
                        placeholder="E = mc^2"
                        onChange={(event) => update(event.target.value)}
                    />
                    <FieldDescription>{tEditor('previewUpdateHint')}</FieldDescription>
                </Field>
            </div>
        </InspectorSection>
    );
}
