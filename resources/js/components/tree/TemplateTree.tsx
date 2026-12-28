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
    const items = useMemo(() => {
        function children(parent: number | null): ArticleTreeItem[] {
            return templates
                .filter((item) => item.template_parent_id === parent)
                .map((item) => ({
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
        return toArticleTreeNodes(children(null));
    }, [templates, t]);

    useEffect(() => {
        const path: string[] = [];
        let current = activeId;
        while (current && !path.includes(String(current))) {
            path.push(String(current));
            current = templates.find((item) => item.id === current)?.template_parent_id ?? undefined;
        }
        setExpanded((previous) => [...new Set([...previous, ...path])]);
    }, [activeId, templates]);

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
