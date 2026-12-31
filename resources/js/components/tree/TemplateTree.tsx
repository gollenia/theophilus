import { router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TreeView } from '@/components/ui/tree/TreeView';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { toArticleTreeNodes } from '@/lib/articleTree';
import { store } from '@/routes/templates';
import TreeNode from './TreeNode';

export type TemplateTreeItem = {
    id: number;
    title: string;
    icon?: string | null;
    icon_type?: string | null;
    icon_color?: string | null;
    template_parent_id: number | null;
};

export function TemplateTree({
    workspace,
    templates,
    activeId,
}: {
    workspace: WorkspaceSummary;
    templates: TemplateTreeItem[];
    activeId?: number;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const [expanded, setExpanded] = useState<string[]>([]);
    const { items, parents } = useMemo(() => {
        const groups = new Map<number | null, TemplateTreeItem[]>();
        const parents = new Map<number, number | null>();
        for (const template of templates) {
            const parent = template.template_parent_id;
            parents.set(template.id, parent);
            const siblings = groups.get(parent);
            if (siblings) siblings.push(template);
            else groups.set(parent, [template]);
        }
        function children(parent: number | null): ArticleTreeItem[] {
            return (groups.get(parent) ?? []).map((item) => ({
                id: item.id,
                resource_id: item.id,
                type: 'article',
                title: item.title || t('navigation:unnamed'),
                icon: item.icon,
                icon_type: item.icon_type,
                icon_color: item.icon_color,
                children: children(item.id),
            }));
        }
        return { items: toArticleTreeNodes(children(null)), parents };
    }, [templates, t]);

    useEffect(() => {
        if (!activeId || !parents.has(activeId)) return;
        const path = new Set<string>();
        let current: number | undefined = activeId;
        while (current && !path.has(String(current))) {
            path.add(String(current));
            current = parents.get(current) ?? undefined;
        }
        setExpanded((previous) => [...new Set([...previous, ...path])]);
    }, [activeId, parents]);

    return (
        <TreeView
            aria-label={t('navigation:sidebar.templates')}
            showGuideLines={false}
            className="space-y-0.5"
            items={items}
            expandedIds={expanded}
            onExpandedIdsChange={setExpanded}
            selectedIds={activeId ? [String(activeId)] : []}
            indentationWidth={20}
            selectionMode="single"
            renderNode={(props) => (
                <TreeNode
                    {...props}
                    workspace={workspace}
                    isTemplate
                    indentationOffset={20}
                    onCreateChild={(parent) => {
                        setExpanded((previous) => [...new Set([...previous, String(parent.id)])]);
                        router.post(store.url({ workspace }), { parent_id: parent.resource_id });
                    }}
                />
            )}
        />
    );
}
