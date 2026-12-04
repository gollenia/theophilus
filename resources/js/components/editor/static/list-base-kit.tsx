import { BaseListPlugin, isOrderedList } from '@platejs/list';
import { KEYS } from 'platejs';
import { BlockListStatic } from '@/components/editor/static/block-list-static';
import { BaseIndentKit } from '@/components/editor/static/indent-base-kit';

export const BaseListKit = [
    ...BaseIndentKit,
    BaseListPlugin.configure({
        inject: {
            nodeProps: {
                nodeKey: KEYS.listType,
                query: ({ nodeProps }) => {
                    const element = nodeProps.element;

                    return !!element?.listStyleType && !isOrderedList(element);
                },
                transformProps: ({ props }) => ({
                    ...props,
                    role: 'listitem',
                    style: {
                        ...props.style,
                        display: 'list-item',
                    },
                }),
            },
            targetPlugins: [...KEYS.heading, KEYS.p, KEYS.blockquote, KEYS.codeBlock, KEYS.toggle],
        },
        render: {
            belowNodes: BlockListStatic,
        },
    }),
];
