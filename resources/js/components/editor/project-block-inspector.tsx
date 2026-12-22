import { ChartGantt, Check, FolderKanban, ListChecks, PanelsTopLeft } from 'lucide-react';
import type { TElement } from 'platejs';
import { Button } from '@/components/ui/button';
import { InspectorSection } from '@/components/ui/inspector-section';
import { PagePicker } from '@/components/workspace/PagePicker';
import type { SelectedBlock } from './block-inspector';
import { useProjectBlocks } from './project-block-data';

const views = [
    { value: 'overview', label: 'Projektübersicht', icon: FolderKanban },
    { value: 'subtasks', label: 'Unteraufgaben', icon: ListChecks },
    { value: 'gantt', label: 'Gantt', icon: ChartGantt },
] as const;

export function ProjectBlockInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const store = useProjectBlocks();
    const { editor, element } = block;
    function update(fields: { projectId: number } | { view: (typeof views)[number]['value'] }) {
        if (!canEdit) return;
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path || editor.api.node<TElement>(path)?.[0].type !== 'project_block') return;
        editor.tf.setNodes(fields, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ ...block, path, element: updated[0] });
    }
    const options =
        store?.tasks
            .filter((task) => task.subtasks.length)
            .map((task) => ({ value: String(task.id), label: task.title }))
            .sort((a, b) => a.label.localeCompare(b.label, 'de')) ?? [];
    return (
        <>
            <InspectorSection title="Projekt" icon={<FolderKanban />}>
                <div className="space-y-2 pt-2">
                    <PagePicker
                        label="Projekt auswählen"
                        placeholder={
                            store?.loading
                                ? 'Lädt …'
                                : element.projectId
                                  ? 'Projekt nicht verfügbar'
                                  : 'Projekt auswählen'
                        }
                        searchPlaceholder="Projekte suchen …"
                        disabled={!canEdit || !options.length}
                        options={options}
                        value={typeof element.projectId === 'number' ? String(element.projectId) : null}
                        onChange={(value) => update({ projectId: Number(value) })}
                    />
                    <p className="text-xs text-muted-foreground">
                        {!store?.loading && !store?.failed && !options.length
                            ? 'Lege zuerst eine Aufgabe mit Unteraufgaben an. '
                            : ''}
                        Nur du siehst die Inhalte deiner Projekte.
                    </p>
                </div>
            </InspectorSection>
            <InspectorSection title="Ansicht" icon={<PanelsTopLeft />}>
                {views.map(({ value, label, icon: Icon }) => {
                    const active = (element.view ?? 'overview') === value;
                    return (
                        <Button
                            key={value}
                            type="button"
                            disabled={!canEdit}
                            variant="ghost"
                            aria-pressed={active}
                            className="w-full justify-start aria-pressed:bg-muted"
                            onClick={() => update({ view: value })}
                        >
                            <Icon />
                            {label}
                            {active && <Check className="ml-auto" />}
                        </Button>
                    );
                })}
            </InspectorSection>
        </>
    );
}
