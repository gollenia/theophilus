import { cn } from 'cn';
import { createSlatePlugin } from 'platejs';
import { createPlatePlugin, PlateLeaf, type PlateLeafProps } from 'platejs/react';
import { SlateLeaf, type SlateLeafProps } from 'platejs/static';
import { badgeVariants } from '@/components/ui/badge';
import { colorStyle } from '@/lib/color-palette';

function tagClass(color: unknown): string {
    const style = colorStyle(typeof color === 'string' ? color : null);
    return cn(
        badgeVariants({ variant: 'secondary', size: 'lg', radius: 'full' }),
        'inline h-auto whitespace-normal [box-decoration-break:clone] [print-color-adjust:exact]',
        style.icon,
    );
}

function TagLeaf(props: PlateLeafProps) {
    return (
        <PlateLeaf {...props} className={tagClass(props.leaf.tagColor)}>
            {props.children}
        </PlateLeaf>
    );
}

function TagLeafStatic(props: SlateLeafProps) {
    return (
        <SlateLeaf {...props} className={tagClass(props.leaf.tagColor)}>
            {props.children}
        </SlateLeaf>
    );
}

export const TextTagPlugin = createPlatePlugin({ key: 'tagColor', node: { isLeaf: true } })
    .withComponent(TagLeaf)
    .overrideEditor(({ editor, tf: { insertBreak } }) => ({
        transforms: {
            insertBreak() {
                const hasTag = !!editor.api.marks()?.tagColor;
                insertBreak();
                if (hasTag) editor.tf.removeMark('tagColor');
            },
        },
    }));
export const BaseTextTagPlugin = createSlatePlugin({ key: 'tagColor', node: { isLeaf: true } }).withComponent(
    TagLeafStatic,
);
