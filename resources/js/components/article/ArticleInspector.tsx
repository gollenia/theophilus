import type { ComponentProps } from 'react';
import { DocumentInspector } from '@/components/article/DocumentInspector';
import { BibleInspector } from '@/components/editor/bible-inspector';
import { BlockInspector } from '@/components/editor/block-inspector';
import { BlockReferenceInspector } from '@/components/editor/block-reference-inspector';
import { ChildPagesInspector } from '@/components/editor/child-pages-inspector';
import { MarginaliaInspector } from '@/components/editor/marginalia-inspector';
import { ProjectBlockInspector } from '@/components/editor/project-block-inspector';
import type { AnnotationsState } from '@/components/editor/use-annotations';
import { AssignedTags } from '@/components/tags/TagSelector';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyInspector } from '@/components/views/table/PropertyInspector';

type Props = {
    annotations: AnnotationsState;
    tab: string;
    onTabChange: (tab: string) => void;
    document: ComponentProps<typeof DocumentInspector>;
    block: ComponentProps<typeof BlockInspector>;
    onBlockChange: (block: NonNullable<ComponentProps<typeof BlockInspector>['block']>) => void;
    properties: ComponentProps<typeof PropertyInspector>['data'] | null;
};

export function ArticleInspector({ annotations, tab, onTabChange, document, block, onBlockChange, properties }: Props) {
    return (
        <Tabs
            key={document.article.id}
            value={tab}
            onValueChange={(value) => {
                if (value) onTabChange(value);
            }}
        >
            <TabsList variant="line" className="mb-3.5 w-full">
                <TabsTrigger value="document">Dokument</TabsTrigger>
                <TabsTrigger value="block">Block</TabsTrigger>
                {properties && <TabsTrigger value="properties">Properties</TabsTrigger>}
            </TabsList>
            <TabsContent value="document">
                <div className="mb-4 grid gap-1">
                    <span className="text-sm text-muted-foreground">Tags</span>
                    <AssignedTags articleId={document.article.id} />
                </div>
                <DocumentInspector {...document} />
            </TabsContent>
            <TabsContent value="block">
                <div className="space-y-4">
                    {block.block && block.block.type !== 'bible_reference' && (
                        <MarginaliaInspector
                            block={block.block}
                            canEdit={block.canEdit}
                            onChange={onBlockChange}
                            annotations={annotations}
                        />
                    )}
                    {block.block?.type === 'bible_reference' ? (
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
                </div>
            </TabsContent>
            {properties && (
                <TabsContent value="properties">
                    <PropertyInspector key={document.article.id} workspace={document.workspace} data={properties} />
                </TabsContent>
            )}
        </Tabs>
    );
}
