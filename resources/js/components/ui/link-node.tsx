import { getLinkAttributes, unwrapLink } from '@platejs/link';
import { LinkPlugin, triggerFloatingLinkEdit } from '@platejs/link/react';
import { cn } from 'cn';
import { ExternalLink, Pencil, Unlink } from 'lucide-react';
import type { TLinkElement } from 'platejs';
import { PlateElement, type PlateElementProps, useEditorReadOnly } from 'platejs/react';
import { forwardRef, type HTMLAttributes, type MouseEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseArticleLink, parseBlockLink } from '@/components/editor/block-link';
import { ReferenceDialog } from '@/components/editor/reference-dialog';
import { useArticleLinkNavigation } from '@/components/editor/use-article-link-navigation';
import {
    ContextMenu,
    ContextMenuCheckboxItem,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { inlineSuggestionVariants } from '@/lib/suggestion';

const LinkTrigger = forwardRef<HTMLAnchorElement, PlateElementProps<TLinkElement> & HTMLAttributes<HTMLAnchorElement>>(
    function LinkTrigger(
        { onContextMenu, onPointerDown, onPointerMove, onPointerCancel, onKeyDown, onKeyUp, ...props },
        ref,
    ) {
        return (
            <PlateElement
                {...props}
                ref={ref}
                as="a"
                attributes={{
                    ...props.attributes,
                    onContextMenu,
                    onPointerDown,
                    onPointerMove,
                    onPointerCancel,
                    onKeyDown,
                    onKeyUp,
                }}
            />
        );
    },
);

export function LinkElement(props: PlateElementProps<TLinkElement>) {
    const { t: tEditor } = useTranslation('editor');

    const { editor, element } = props;
    const readOnly = useEditorReadOnly();
    const editAfterClose = useRef(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const attributes = getLinkAttributes(editor, element);
    const internalReference = typeof element.url === 'string' && parseArticleLink(element.url);
    const navigateToArticle = useArticleLinkNavigation();

    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger
                    render={
                        <LinkTrigger
                            {...props}
                            className={cn(
                                'cursor-pointer text-primary underline decoration-primary underline-offset-4',
                                inlineSuggestionVariants(),
                            )}
                            attributes={{
                                ...props.attributes,
                                ...attributes,
                                rel: attributes.target === '_blank' ? 'noopener noreferrer' : undefined,
                                onClick: (event: MouseEvent<HTMLAnchorElement>) => {
                                    if (
                                        !attributes.href ||
                                        event.button !== 0 ||
                                        event.metaKey ||
                                        event.ctrlKey ||
                                        event.shiftKey ||
                                        event.altKey
                                    )
                                        return;
                                    event.preventDefault();
                                    if (internalReference && element.openInModal === true) setDialogOpen(true);
                                    else if (attributes.target === '_blank')
                                        window.open(attributes.href, '_blank', 'noopener,noreferrer');
                                    else if (internalReference)
                                        void navigateToArticle(attributes.href, internalReference.block);
                                    else window.location.assign(attributes.href);
                                },
                            }}
                        />
                    }
                >
                    {props.children}
                </ContextMenuTrigger>

                <ContextMenuContent
                    finalFocus={() => {
                        if (!editAfterClose.current) return true;
                        editAfterClose.current = false;
                        const path = editor.api.findPath(element);
                        if (path) {
                            requestAnimationFrame(() => {
                                editor.tf.select(editor.api.start(path));
                                editor.tf.focus();
                                editor.getApi(LinkPlugin).floatingLink.show('edit', editor.id);
                                triggerFloatingLinkEdit(editor);
                            });
                        }
                        return false;
                    }}
                >
                    {!readOnly && (
                        <ContextMenuItem
                            onClick={() => {
                                editAfterClose.current = true;
                            }}
                        >
                            <Pencil aria-hidden="true" className="size-4" />
                            {tEditor('edit')}
                        </ContextMenuItem>
                    )}
                    {attributes.href && (
                        <ContextMenuItem
                            render={<a href={attributes.href} target="_blank" rel="noopener noreferrer" />}
                        >
                            <ExternalLink aria-hidden="true" className="size-4" />
                            {tEditor('openInNewTab')}
                        </ContextMenuItem>
                    )}
                    {!readOnly && typeof element.url === 'string' && parseBlockLink(element.url) && (
                        <ContextMenuItem
                            onClick={() => {
                                const path = editor.api.findPath(element);
                                if (!path) return;
                                editor.tf.removeNodes({ at: path });
                                editor.tf.insertNodes(
                                    { type: 'block_embed', url: element.url, children: [{ text: '' }] },
                                    { at: [path[0] + 1] },
                                );
                                editor.tf.focus();
                            }}
                        >
                            {tEditor('embedBlock')}
                        </ContextMenuItem>
                    )}
                    {!readOnly && internalReference && (
                        <ContextMenuCheckboxItem
                            checked={element.openInModal === true}
                            onCheckedChange={(checked) => {
                                const path = editor.api.findPath(element);
                                if (path) editor.tf.setNodes({ openInModal: checked }, { at: path });
                            }}
                        >
                            {tEditor('openInDialog')}
                        </ContextMenuCheckboxItem>
                    )}
                    {!readOnly && (
                        <ContextMenuItem
                            onClick={() => {
                                const path = editor.api.findPath(element);
                                if (path) unwrapLink(editor, { at: path });
                            }}
                        >
                            <Unlink aria-hidden="true" className="size-4" />
                            {tEditor('removeLink')}
                        </ContextMenuItem>
                    )}
                </ContextMenuContent>
            </ContextMenu>
            {internalReference && typeof element.url === 'string' && (
                <ReferenceDialog url={element.url} open={dialogOpen} onOpenChange={setDialogOpen} />
            )}
        </>
    );
}
