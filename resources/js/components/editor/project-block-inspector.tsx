import { ChartGantt, Check, FolderKanban, ListChecks, PanelsTopLeft } from 'lucide-react';
import type { TElement } from 'platejs';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { InspectorSection } from '@/components/ui/inspector-section';
import { PagePicker } from '@/components/workspace/PagePicker';
import type { SelectedBlock } from './block-inspector';
import { useProjectBlocks } from './project-block-data';

export function ProjectBlockInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const { t: tEditor, i18n } = useTranslation('editor');
    const views = [
        { value: 'overview', label: tEditor('projectOverview'), icon: FolderKanban },
        { value: 'subtasks', label: tEditor('subtasks'), icon: ListChecks },
        { value: 'gantt', label: tEditor('gantt'), icon: ChartGantt },
    ] as const;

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
            .sort((a, b) => a.label.localeCompare(b.label, i18n.language)) ?? [];
    return (
        <>
            <InspectorSection title={tEditor('project')} icon={<FolderKanban />}>
                <div className="space-y-2 pt-2">
                    <PagePicker
                        label={tEditor('selectProject')}
                        placeholder={
                            store?.loading
                                ? tEditor('loadingProjectList')
                                : element.projectId
                                  ? tEditor('projectUnavailable')
                                  : tEditor('selectProject')
                        }
                        searchPlaceholder={tEditor('searchProjects')}
                        disabled={!canEdit || !options.length}
                        options={options}
                        value={typeof element.projectId === 'number' ? String(element.projectId) : null}
                        onChange={(value) => update({ projectId: Number(value) })}
                    />
                    <p className="text-xs text-muted-foreground">
                        {!store?.loading && !store?.failed && !options.length
                            ? tEditor('createATaskWithSubtasksFirst')
                            : ''}
                        {tEditor('onlyYouCanSeeYourProject')}
                    </p>
                </div>
            </InspectorSection>
            <InspectorSection title={tEditor('view')} icon={<PanelsTopLeft />}>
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
