import { Workflow as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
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
        <InspectorSection title="Mermaid" icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                <Field className="gap-2">
                    <FieldLabel htmlFor={lookId}>Look</FieldLabel>
                    <Select
                        value={getMermaidLook(element.look)}
                        disabled={!canEdit}
                        items={{ classic: 'Classic', neo: 'Neo', handDrawn: 'Handgezeichnet' }}
                        onValueChange={(value) => {
                            if (value) update({ look: getMermaidLook(value) });
                        }}
                    >
                        <SelectTrigger id={lookId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="classic">Classic</SelectItem>
                            <SelectItem value="neo">Neo</SelectItem>
                            <SelectItem value="handDrawn">Handgezeichnet</SelectItem>
                        </SelectContent>
                    </Select>
                    <FieldDescription>Look-Einstellungen im Mermaid-Code haben Vorrang.</FieldDescription>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={themeId}>Theme</FieldLabel>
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
                    <FieldDescription>Theme-Einstellungen im Mermaid-Code haben Vorrang.</FieldDescription>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={inputId}>Mermaid-Code</FieldLabel>
                    <Textarea
                        id={inputId}
                        value={typeof element.source === 'string' ? element.source : ''}
                        disabled={!canEdit}
                        rows={12}
                        spellCheck={false}
                        className="font-mono text-sm"
                        onChange={(event) => update({ source: event.target.value })}
                    />
                    <FieldDescription>Die Vorschau im Dokument wird beim Schreiben aktualisiert.</FieldDescription>
                </Field>
            </div>
        </InspectorSection>
    );
}
