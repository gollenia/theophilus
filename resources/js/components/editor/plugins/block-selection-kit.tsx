import { BlockSelectionPlugin } from '@platejs/selection/react';
import { getPluginTypes, KEYS } from 'platejs';
import { BlockSelection } from '@/components/ui/block-selection';

export const BlockSelectionKit = [
    BlockSelectionPlugin.configure(({ editor }) => ({
        options: {
            isSelectable: (element, path) =>
                path.length === 1 &&
                !getPluginTypes(editor, [KEYS.column, KEYS.codeLine, KEYS.td]).includes(element.type),
        },
        render: {
            belowRootNodes: (props) =>
                [props.className, props.attributes.className].filter(Boolean).join(' ').includes('slate-selectable') ? (
                    <BlockSelection plugin={props.plugin} />
                ) : null,
        },
    })),
];
