import { Link, router } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Database, FilePlus2, MoreHorizontal, Plus } from 'lucide-react';
import { useState, type KeyboardEvent, type MouseEvent } from 'react';

import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { destroy as destroyArticle, show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { show as showCollection } from '@/routes/collections';
import { cn } from 'cn';

import { TreeNodeRenderProps } from '../ui/tree/TreeView';
import ArticleIcon from './ArticleIcon';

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
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const isArticle = node.data.type === 'article';
    const resource = { ...node.data, id: node.data.resource_id };
    const articleIconUrl = isArticle ? showArticleIcon.url({ workspace, article: resource }) : undefined;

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

    function deleteArticle(): void {
        router.delete(destroyArticle({ workspace, article: resource }), {
            onSuccess: () => setIsDeleteDialogOpen(false),
            preserveScroll: true,
        });
    }

    return (
        <>
            <div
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
                    {isArticle ? <ArticleIcon article={node.data} uploadUrl={articleIconUrl} /> : <Database className="size-4 shrink-0 text-stone-500" />}
                    <span className="min-w-0 flex-1 truncate">{node.data.title}</span>
                </div>
                {onCreateChild && onCreateChildCollection && isArticle && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                aria-label={`Unterseite oder Collection zu ${node.data.title} erstellen`}
                                className="hidden size-5 shrink-0 group-hover:inline-flex focus:inline-flex"
                                size="icon"
                                title="Unterelement erstellen"
                                variant="ghost"
                            >
                                <Plus aria-hidden="true" className="size-3.5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onSelect={(event) => {
                                event.stopPropagation();
                                onCreateChild(node.data);
                            }}>
                                <FilePlus2 />
                                Neue Unterseite
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(event) => {
                                event.stopPropagation();
                                onCreateChildCollection(node.data);
                            }}>
                                <Database />
                                Neue Collection
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            aria-label={`${node.data.title} verwalten`}
                            className="hidden size-5 shrink-0 group-hover:inline-flex focus:inline-flex"
                            size="icon"
                            title="Weitere Aktionen"
                            variant="ghost"
                        >
                            <MoreHorizontal aria-hidden="true" className="size-3.5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem asChild>
                            <Link href={isArticle ? showArticle({ workspace, article: resource }) : showCollection({ workspace, collection: resource })}>Öffnen</Link>
                        </DropdownMenuItem>
                        {isArticle && workspace.role === 'owner' && (
                            <DropdownMenuItem onSelect={() => setIsDeleteDialogOpen(true)} variant="destructive">
                                Seite löschen
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <Dialog onOpenChange={setIsDeleteDialogOpen} open={isDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Seite löschen?</DialogTitle>
                        <DialogDescription>
                            „{node.data.title}“ wird gelöscht. Unterseiten bleiben als Seiten auf oberster Ebene erhalten.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button onClick={() => setIsDeleteDialogOpen(false)} type="button" variant="outline">Abbrechen</Button>
                        <Button onClick={deleteArticle} type="button" variant="destructive">Löschen</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default TreeNode;
