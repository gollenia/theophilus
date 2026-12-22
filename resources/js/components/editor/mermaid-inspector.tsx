import { Workflow as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { getMermaidLook, type MermaidLook } from '@/components/editor/mermaid-look';
import { getMermaidTheme, type MermaidTheme, mermaidThemes } from '@/components/editor/mermaid-theme';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export function MermaidInspector({
    mermaid,
    canEdit,
    onChange,
}: {
    mermaid: SelectedTable;
    canEdit: boolean;
    onChange: (mermaid: SelectedTable | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const inputId = useId();
    const lookId = useId();
    const themeId = useId();
    const { editor, element } = mermaid;
    function update(properties: { source?: string; look?: MermaidLook; theme?: MermaidTheme }) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        editor.tf.setNodes(properties, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    return (
        <InspectorSection title={tEditor('mermaid')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                <Field className="gap-2">
                    <FieldLabel htmlFor={lookId}>{tEditor('look')}</FieldLabel>
                    <Select
                        value={getMermaidLook(element.look)}
                        disabled={!canEdit}
                        items={{ classic: tEditor('classic'), neo: tEditor('neo'), handDrawn: tEditor('handDrawn') }}
                        onValueChange={(value) => {
                            if (value) update({ look: getMermaidLook(value) });
                        }}
                    >
                        <SelectTrigger id={lookId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="classic">{tEditor('classic')}</SelectItem>
                            <SelectItem value="neo">{tEditor('neo')}</SelectItem>
                            <SelectItem value="handDrawn">{tEditor('handDrawn')}</SelectItem>
                        </SelectContent>
                    </Select>
                    <FieldDescription>{tEditor('mermaidLookOverride')}</FieldDescription>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={themeId}>{tEditor('theme')}</FieldLabel>
                    <Select
                        value={getMermaidTheme(element.theme)}
                        disabled={!canEdit}
                        items={mermaidThemes}
                        onValueChange={(value) => {
                            if (value) update({ theme: getMermaidTheme(value) });
                        }}
                    >
                        <SelectTrigger id={themeId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(mermaidThemes).map(([value, label]) => (
                                <SelectItem key={value} value={value}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldDescription>{tEditor('mermaidThemeOverride')}</FieldDescription>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={inputId}>{tEditor('mermaidCode')}</FieldLabel>
                    <Textarea
                        id={inputId}
                        value={typeof element.source === 'string' ? element.source : ''}
                        disabled={!canEdit}
                        rows={12}
                        spellCheck={false}
                        className="font-mono text-sm"
                        onChange={(event) => update({ source: event.target.value })}
                    />
                    <FieldDescription>{tEditor('previewUpdateHint')}</FieldDescription>
                </Field>
            </div>
        </InspectorSection>
    );
}
