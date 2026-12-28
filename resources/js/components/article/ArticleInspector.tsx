import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { DocumentInspector } from '@/components/article/DocumentInspector';
import { type BibleInsertion, BibleInsertionInspector, BibleInspector } from '@/components/editor/bible-inspector';
import { BlockInspector } from '@/components/editor/block-inspector';
import { BlockReferenceInspector } from '@/components/editor/block-reference-inspector';
import { ChildPagesInspector } from '@/components/editor/child-pages-inspector';
import { MarginaliaInspector } from '@/components/editor/marginalia-inspector';
import { ProjectBlockInspector } from '@/components/editor/project-block-inspector';
import { SharedPropertyList } from '@/components/editor/property-block';
import type { AnnotationsState } from '@/components/editor/use-annotations';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyInspector } from '@/components/views/table/PropertyInspector';

type Props = {
    insertion: BibleInsertion | null;
    onFinishInsertion: (block: ComponentProps<typeof BlockInspector>['block']) => void;
    annotations: AnnotationsState;
    tab: string;
    onTabChange: (tab: string) => void;
    document: ComponentProps<typeof DocumentInspector>;
    block: ComponentProps<typeof BlockInspector>;
    onBlockChange: (block: NonNullable<ComponentProps<typeof BlockInspector>['block']>) => void;
    properties: (ComponentProps<typeof PropertyInspector>['data'] & { shared?: boolean }) | null;
};

export function ArticleInspector({
    insertion,
    onFinishInsertion,
    annotations,
    tab,
    onTabChange,
    document,
    block,
    onBlockChange,
    properties,
}: Props) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <Tabs
            key={document.article.id}
            value={tab}
            onValueChange={(value) => {
                if (value) onTabChange(value);
            }}
        >
            <TabsList variant="inspector">
                <TabsTrigger value="document">{tEditor('document')}</TabsTrigger>
                <TabsTrigger value="block">{tEditor('block')}</TabsTrigger>
                {properties && <TabsTrigger value="properties">{tEditor('properties')}</TabsTrigger>}
            </TabsList>
            <TabsContent value="document">
                <DocumentInspector {...document} />
            </TabsContent>
            <TabsContent value="block">
                <div className="grid min-w-0 gap-3">
                    {insertion ? (
                        <BibleInsertionInspector insertion={insertion} onFinish={onFinishInsertion} />
                    ) : block.block?.type === 'bible_reference' ? (
                        <BibleInspector
                            key={String(block.block.element.id ?? block.block.path)}
                            block={block.block}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                        />
                    ) : block.block?.type === 'block_embed' ? (
                        <BlockReferenceInspector
                            key={String(block.block.element.id ?? block.block.path)}
                            block={block.block}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                        />
                    ) : block.block?.type === 'project_block' ? (
                        <ProjectBlockInspector
                            key={String(block.block.element.id ?? block.block.path)}
                            block={block.block}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                        />
                    ) : block.block?.type === 'child_pages' ? (
                        <ChildPagesInspector
                            key={String(block.block.element.id ?? block.block.path)}
                            block={block.block}
                            articleId={document.article.id}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                        />
                    ) : (
                        <BlockInspector {...block} />
                    )}
                    {!insertion && block.block && block.block.type !== 'bible_reference' && (
                        <MarginaliaInspector
                            key={String(block.block.element.id ?? block.block.path)}
                            block={block.block}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                            annotations={annotations}
                        />
                    )}
                </div>
            </TabsContent>
            {properties && (
                <TabsContent value="properties">
                    {properties.shared ? (
                        <SharedPropertyList />
                    ) : (
                        <PropertyInspector key={document.article.id} workspace={document.workspace} data={properties} />
                    )}
                </TabsContent>
            )}
        </Tabs>
    );
}
