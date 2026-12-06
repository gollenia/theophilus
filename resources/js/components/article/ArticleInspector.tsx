import type { ComponentProps } from 'react';
import { DocumentInspector } from '@/components/article/DocumentInspector';
import { BlockInspector } from '@/components/editor/block-inspector';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyInspector } from '@/components/views/table/PropertyInspector';

type Props = {
    tab: string;
    onTabChange: (tab: string) => void;
    document: ComponentProps<typeof DocumentInspector>;
    block: ComponentProps<typeof BlockInspector>;
    properties: ComponentProps<typeof PropertyInspector>['data'] | null;
};

export function ArticleInspector({ tab, onTabChange, document, block, properties }: Props) {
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
                <DocumentInspector {...document} />
            </TabsContent>
            <TabsContent value="block">
                <BlockInspector {...block} />
            </TabsContent>
            {properties && (
                <TabsContent value="properties">
                    <PropertyInspector key={document.article.id} workspace={document.workspace} data={properties} />
                </TabsContent>
            )}
        </Tabs>
    );
}
