import { router } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Copy, Database, ExternalLink, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import {
    ContextMenu,
    ContextMenuTrigger,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
} from '@/components/ui/context-menu';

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
    isTemplate?: boolean;
    indentationOffset?: number;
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
    isTemplate = false,
    indentationOffset = 0,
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
        router.post(
            isArticle
                ? duplicateArticle.url({ workspace, article: resource })
                : duplicateCollection.url({ workspace, collection: resource }),
            {},
            {
                onError: (errors) =>
                    setDuplicateError(errors.duplicate ?? 'Das Element konnte nicht dupliziert werden.'),
                onFinish: () => setDuplicating(false),
            },
        );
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
            <ContextMenu>
                <ContextMenuTrigger>
                    <div
                        className={cn(
                            'group flex items-center gap-1.5 rounded-md px-2 py-1 text-sm select-none',
                            'hover:bg-accent/50',
                            isSelected && 'bg-accent text-accent-foreground',
                            isFocused && !isSelected && 'ring-1 ring-ring',
                            isDragging && 'opacity-50',
                        )}
                        style={{ paddingLeft: depth * 20 + 8 + indentationOffset }}
                    >
                        <div
                            className="flex min-w-0 flex-1 items-center gap-1.5"
                            onClick={() => {
                                select();
                                router.visit(
                                    isArticle
                                        ? showArticle({ workspace, article: resource })
                                        : showCollection({ workspace, collection: resource }),
                                );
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
                                {hasChildren &&
                                    (isExpanded ? (
                                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                    ) : (
                                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                                    ))}
                            </span>
                            {isArticle ? (
                                <ArticleIcon article={node.data} uploadUrl={articleIconUrl} />
                            ) : (
                                <CollectionIcon
                                    icon={node.data.icon}
                                    iconType={node.data.icon_type}
                                    uploadUrl={showCollectionIcon.url({ workspace, collection: resource })}
                                />
                            )}
                            <span className="min-w-0 flex-1 truncate">{node.data.title}</span>
                        </div>
                    </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                    <ContextMenuItem
                        render={
                            <a
                                href={
                                    isArticle
                                        ? showArticle.url({ workspace, article: resource })
                                        : showCollection.url({ workspace, collection: resource })
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                            />
                        }
                    >
                        <ExternalLink aria-hidden="true" className="size-4" />
                        In neuem Tab öffnen
                    </ContextMenuItem>
                    {(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && onCreateChild && (
                        <ContextMenuItem onClick={() => onCreateChild(node.data)}>
                            <FilePlus2 aria-hidden="true" className="size-4" />
                            {isTemplate ? 'Neue Untervorlage' : 'Neue Seite'}
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') &&
                        isArticle &&
                        onCreateChildCollection && (
                            <ContextMenuItem onClick={() => onCreateChildCollection(node.data)}>
                                <Database aria-hidden="true" className="size-4" />
                                Neue Datenbank
                            </ContextMenuItem>
                        )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') &&
                        isArticle &&
                        (onCreateChild || onCreateChildCollection) && <ContextMenuSeparator />}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && !isTemplate && (
                        <ContextMenuItem disabled={duplicating} onClick={duplicate}>
                            <Copy aria-hidden="true" className="size-4" />
                            Duplizieren
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && (
                        <ContextMenuItem onClick={() => setIsRenameDialogOpen(true)}>
                            <Pencil aria-hidden="true" className="size-4" />
                            Umbenennen
                        </ContextMenuItem>
                    )}
                    {workspace.role === 'owner' && (
                        <ContextMenuItem variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
                            <Trash2 aria-hidden="true" className="size-4 text-red-600" />
                            Löschen
                        </ContextMenuItem>
                    )}
                </ContextMenuContent>
            </ContextMenu>
            <Dialog
                open={!!duplicateError}
                onOpenChange={(open) => {
                    if (!open) setDuplicateError('');
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Duplizieren fehlgeschlagen</DialogTitle>
                        <DialogDescription>{duplicateError}</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
            <TreeNodeDialogs
                node={node.data}
                isTemplate={isTemplate}
                workspace={workspace}
                renaming={isRenameDialogOpen}
                deleting={isDeleteDialogOpen}
                onRenameOpenChange={setIsRenameDialogOpen}
                onDeleteOpenChange={setIsDeleteDialogOpen}
            />
        </>
    );
};

export default TreeNode;
