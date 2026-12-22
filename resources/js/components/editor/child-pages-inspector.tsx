import { usePage } from '@inertiajs/react';
import { FileText } from 'lucide-react';
import type { TElement } from 'platejs';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { InspectorSection } from '@/components/ui/inspector-section';
import { PagePicker } from '@/components/workspace/PagePicker';
import { pageSearchPaths } from '@/components/workspace/pageSearchPaths';
import type { ArticleTreeItem } from '@/components/workspace/types';

export function ChildPagesInspector({
    block,
    articleId,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    articleId: number;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const unnamed = t('navigation:unnamed');
    const { articles = [] } = usePage<{ articles?: ArticleTreeItem[] }>().props;
    const options = useMemo(() => {
        const paths = pageSearchPaths(articles, unnamed);
        const pages: { value: string; label: string; detail?: string }[] = [];
        function visit(nodes: ArticleTreeItem[]) {
            for (const node of nodes) {
                if (node.type === 'article' && node.resource_id !== articleId) {
                    pages.push({
                        value: String(node.resource_id),
                        label: node.title.trim() ? node.title : unnamed,
                        detail: paths.get(node.resource_id),
                    });
                }
                visit(node.children);
            }
        }
        visit(articles);
        return [{ value: 'current', label: t('picker.current') }, ...pages];
    }, [articles, articleId, unnamed, t]);
    const source = block.element.sourceArticleId;
    const value = typeof source === 'number' && source > 0 && source !== articleId ? String(source) : 'current';

    return (
        <InspectorSection title={t('picker.source')} icon={<FileText />}>
            <div className="space-y-2 pt-2">
                <PagePicker
                    label={t('picker.parent')}
                    value={value}
                    options={options}
                    placeholder={t('picker.missingPage')}
                    disabled={!canEdit}
                    onChange={(selected) => {
                        const { editor, element } = block;
                        const path =
                            editor.api.findPath(element) ??
                            (typeof element.id === 'string'
                                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                                : undefined);
                        if (!path) return;
                        editor.tf.setNodes(
                            { sourceArticleId: selected === 'current' ? null : Number(selected) },
                            { at: path },
                        );
                        const updated = editor.api.node<TElement>(path);
                        if (updated) onChange({ ...block, path, element: updated[0] });
                    }}
                />
                <p className="text-xs text-muted-foreground">{t('picker.hint')}</p>
            </div>
        </InspectorSection>
    );
}
