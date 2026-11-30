import { router } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Copy, Database, ExternalLink, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { ContextMenu } from 'radix-ui';

import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { duplicate as duplicateArticle, show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { duplicate as duplicateCollection, show as showCollection } from '@/routes/collections';
import { show as showCollectionIcon } from '@/routes/collections/icon';
import { cn } from 'cn';

import { TreeNodeRenderProps } from '../ui/tree/TreeView';
import ArticleIcon from './ArticleIcon';
import { CollectionIcon } from '@/components/views/CollectionIcon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TreeNodeDialogs } from './TreeNodeDialogs';

interface ArticleTreeNodeProps extends TreeNodeRenderProps<ArticleTreeItem> {
    workspace: WorkspaceSummary;
    onCreateChild?: (article: ArticleTreeItem) => void;
    onCreateChildCollection?: (article: ArticleTreeItem) => void;
}

const TreeNode = ({
    node,
    isExpanded,
    isSelected,
    isFocused,
    isDragging,
    depth,
    hasChildren,
    toggle,
    select,
    workspace,
    onCreateChild,
    onCreateChildCollection,
}: ArticleTreeNodeProps) => {
    const [duplicateError, setDuplicateError] = useState('');
    const [duplicating, setDuplicating] = useState(false);
    const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const isArticle = node.data.type === 'article';
    const resource = { ...node.data, id: node.data.resource_id };
    const articleIconUrl = isArticle ? showArticleIcon.url({ workspace, article: resource }) : undefined;

    function duplicate(): void {
        if (duplicating) return;
        setDuplicating(true);
        router.post(isArticle ? duplicateArticle.url({ workspace, article: resource }) : duplicateCollection.url({ workspace, collection: resource }), {}, {
            onError: (errors) => setDuplicateError(errors.duplicate ?? 'Das Element konnte nicht dupliziert werden.'),
            onFinish: () => setDuplicating(false),
        });
    }

    function stopLink(event: MouseEvent<HTMLSpanElement>): void {
        event.preventDefault();
        event.stopPropagation();
    }

    function handleActionKeyDown(event: KeyboardEvent<HTMLSpanElement>, action: () => void): void {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            action();
        }
    }

    return (
        <>
            <ContextMenu.Root><ContextMenu.Trigger asChild><div
                className={cn(
                    'group flex items-center gap-1.5 rounded-md px-2 py-1 text-sm select-none',
                    'hover:bg-accent/50',
                    isSelected && 'bg-accent text-accent-foreground',
                    isFocused && !isSelected && 'ring-1 ring-ring',
                    isDragging && 'opacity-50',
                )}
                style={{ paddingLeft: depth * 20 + 8 }}
            >
                <div
                    className="flex min-w-0 flex-1 items-center gap-1.5"
                    onClick={() => {
                        select();
                        router.visit(isArticle ? showArticle({ workspace, article: resource }) : showCollection({ workspace, collection: resource }));
                    }}
                >
                    <span
                    aria-label={isExpanded ? 'Unterseiten einklappen' : 'Unterseiten ausklappen'}
                    className="flex h-4 w-4 shrink-0 items-center justify-center"
                    onClick={(event) => {
                        stopLink(event);
                        if (hasChildren) {
                            toggle();
                        }
                    }}
                    onKeyDown={(event) => handleActionKeyDown(event, toggle)}
                    role={hasChildren ? 'button' : undefined}
                    tabIndex={hasChildren ? 0 : undefined}
                >
                    {hasChildren && (isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    ))}
                    </span>
                    {isArticle ? <ArticleIcon article={node.data} uploadUrl={articleIconUrl} /> : <CollectionIcon icon={node.data.icon} iconType={node.data.icon_type} uploadUrl={showCollectionIcon.url({ workspace, collection: resource })} />}
                    <span className="min-w-0 flex-1 truncate">{node.data.title}</span>
                </div>
            </div>
            </ContextMenu.Trigger><ContextMenu.Portal><ContextMenu.Content className="z-50 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"><ContextMenu.Item asChild><a className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent" href={isArticle ? showArticle.url({ workspace, article: resource }) : showCollection.url({ workspace, collection: resource })} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" className="size-4" />In neuem Tab öffnen</a></ContextMenu.Item>{(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && onCreateChild && <ContextMenu.Item className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent" onSelect={() => onCreateChild(node.data)}><FilePlus2 aria-hidden="true" className="size-4" />Neue Seite</ContextMenu.Item>}{(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && onCreateChildCollection && <ContextMenu.Item className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent" onSelect={() => onCreateChildCollection(node.data)}><Database aria-hidden="true" className="size-4" />Neue Datenbank</ContextMenu.Item>}{(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && (onCreateChild || onCreateChildCollection) && <ContextMenu.Separator className="my-1 h-px bg-border" />}{(workspace.role === 'owner' || workspace.role === 'editor') && <ContextMenu.Item disabled={duplicating} className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent data-[disabled]:opacity-50" onSelect={duplicate}><Copy aria-hidden="true" className="size-4" />Duplizieren</ContextMenu.Item>}{(workspace.role === 'owner' || workspace.role === 'editor') && <ContextMenu.Item className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent" onSelect={() => setIsRenameDialogOpen(true)}><Pencil aria-hidden="true" className="size-4" />Umbenennen</ContextMenu.Item>}{workspace.role === 'owner' && <ContextMenu.Item className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-red-600 outline-none focus:bg-accent focus:text-red-600" onSelect={() => setIsDeleteDialogOpen(true)}><Trash2 aria-hidden="true" className="size-4 text-red-600" />Löschen</ContextMenu.Item>}</ContextMenu.Content></ContextMenu.Portal></ContextMenu.Root>
            <Dialog open={!!duplicateError} onOpenChange={(open) => { if (!open) setDuplicateError(''); }}><DialogContent><DialogHeader><DialogTitle>Duplizieren fehlgeschlagen</DialogTitle><DialogDescription>{duplicateError}</DialogDescription></DialogHeader></DialogContent></Dialog>
            <TreeNodeDialogs node={node.data} workspace={workspace} renaming={isRenameDialogOpen} deleting={isDeleteDialogOpen} onRenameOpenChange={setIsRenameDialogOpen} onDeleteOpenChange={setIsDeleteDialogOpen} />
        </>
    );
};

export default TreeNode;
