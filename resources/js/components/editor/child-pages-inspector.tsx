import { usePage } from '@inertiajs/react';
import { Columns2, FileText } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverLayoutPicker } from '@/components/article/CoverLayoutPicker';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PagePicker } from '@/components/workspace/PagePicker';
import { pageSearchPaths } from '@/components/workspace/pageSearchPaths';
import type { ArticleTreeItem } from '@/components/workspace/types';
import { type CardColumns, cardColumns, readCardColumns } from './child-page-columns';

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
    const { t: tEditor } = useTranslation('editor');
    const columnId = useId();
    const counts = {
        auto: tEditor('automatic'),
        ...Object.fromEntries(cardColumns.map((count) => [String(count), tEditor('columns', { count })])),
    };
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

    function update(
        fields: { sourceArticleId: number | null } | { columns: CardColumns | null } | { titleInImage: boolean },
    ) {
        if (!canEdit) return;
        const { editor, element } = block;
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path || editor.api.node<TElement>(path)?.[0].type !== 'child_pages') return;
        editor.tf.setNodes(fields, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ ...block, path, element: updated[0] });
    }
    return (
        <>
            <InspectorSection title={t('picker.source')} icon={<FileText />}>
                <div className="space-y-2 pt-2">
                    <PagePicker
                        label={t('picker.parent')}
                        value={value}
                        options={options}
                        placeholder={t('picker.missingPage')}
                        disabled={!canEdit}
                        onChange={(selected) =>
                            update({ sourceArticleId: selected === 'current' ? null : Number(selected) })
                        }
                    />
                    <p className="text-xs text-muted-foreground">{t('picker.hint')}</p>
                </div>
            </InspectorSection>
            <InspectorSection title={tEditor('layout')} icon={<Columns2 />}>
                <CoverLayoutPicker
                    title={tEditor('cardDesign')}
                    labels={{ standard: tEditor('titleBelowImage'), cover: tEditor('titleInImage') }}
                    selected={block.element.titleInImage === true ? 'cover' : 'standard'}
                    disabled={!canEdit}
                    onChange={(layout) => update({ titleInImage: layout === 'cover' })}
                />
                <Field className="mt-4 gap-2">
                    <FieldLabel htmlFor={columnId}>{tEditor('columns')}</FieldLabel>
                    <Select
                        items={counts}
                        value={String(readCardColumns(block.element.columns) ?? 'auto')}
                        disabled={!canEdit}
                        onValueChange={(next) => {
                            if (next) update({ columns: readCardColumns(Number(next)) });
                        }}
                    >
                        <SelectTrigger id={columnId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="auto">{counts.auto}</SelectItem>
                            {cardColumns.map((count) => (
                                <SelectItem key={count} value={String(count)}>
                                    {tEditor('columns', { count })}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldDescription>{tEditor('childPageColumnsHint')}</FieldDescription>
                </Field>
            </InspectorSection>
        </>
    );
}
