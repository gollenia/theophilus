import { Link, router, usePage } from '@inertiajs/react';
import { cn } from 'cn';
import {
    ChevronDown,
    ChevronRight,
    Copy,
    Database,
    ExternalLink,
    FilePlus2,
    FileStack,
    Folder,
    FolderInput,
    Pencil,
    PencilLine,
    Printer,
    Share2,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ShareArticleDialog } from '@/components/article/ShareArticleDialog';
import { requestDocumentSmoothing } from '@/components/editor/text-smoothing-navigation';
import { IconSelector } from '@/components/iconSelector/IconSelector';
import { DocumentShortcut } from '@/components/tree/DocumentShortcut';
import { FavoriteMenuItem } from '@/components/tree/FavoriteMenuItem';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CollectionIcon } from '@/components/views/CollectionIcon';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import type { ArticleTreeItem, WorkspaceSummary } from '@/components/workspace/types';
import { duplicate as duplicateArticle, print as printArticle, show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { duplicate as duplicateCollection, show as showCollection } from '@/routes/collections';
import { show as showCollectionIcon } from '@/routes/collections/icon';
import { show as showPublicArticle } from '@/routes/public-articles';
import { store as storeTemplate } from '@/routes/templates';
import type { TreeNodeRenderProps } from '../ui/tree/TreeView';
import ArticleIcon from './ArticleIcon';
import { TreeNodeCreateMenu } from './TreeNodeCreateMenu';
import { TreeNodeDialogs } from './TreeNodeDialogs';

interface ArticleTreeNodeProps extends TreeNodeRenderProps<ArticleTreeItem> {
    workspace: WorkspaceSummary;
    displayTitle?: string;
    onCreateChild?: (article: ArticleTreeItem) => void;
    onCreateSibling?: (article: ArticleTreeItem) => void;
    onCreateChildCollection?: (article: ArticleTreeItem) => void;
    onImportChild?: (article: ArticleTreeItem) => void;
    isTemplate?: boolean;
    indentationOffset?: number;
    onMove?: (article: ArticleTreeItem) => void;
    onCopyPath?: (article: ArticleTreeItem) => void;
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
    displayTitle,
    onCreateChild,
    onCreateSibling,
    onCreateChildCollection,
    onImportChild,
    isTemplate = false,
    indentationOffset = 0,
    onMove,
    onCopyPath,
    dragHandleRef,
}: ArticleTreeNodeProps) => {
    const {
        url: currentUrl,
        component,
        props: pageProps,
    } = usePage<{
        workspace?: WorkspaceSummary;
        article?: { id: number };
    }>();
    const [duplicateError, setDuplicateError] = useState('');
    const [favoriteError, setFavoriteError] = useState(false);
    const [duplicating, setDuplicating] = useState(false);
    const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isIconDialogOpen, setIsIconDialogOpen] = useState(false);
    const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
    const isArticle = node.data.type === 'article';
    const title = displayTitle ?? node.data.title;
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

    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger>
                    <div
                        className={cn(
                            'group flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-sm select-none',
                            'hover:bg-accent/50',
                            isSelected && 'bg-accent text-accent-foreground',
                            isFocused && !isSelected && 'ring-1 ring-ring',
                            isDragging && 'opacity-50',
                        )}
                        style={{ paddingLeft: depth * 20 + 8 + indentationOffset }}
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            {hasChildren ? (
                                <button
                                    type="button"
                                    aria-label={isExpanded ? 'Unterseiten einklappen' : 'Unterseiten ausklappen'}
                                    aria-expanded={isExpanded}
                                    className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        toggle();
                                    }}
                                    onKeyDown={(event) => event.stopPropagation()}
                                >
                                    {isExpanded ? (
                                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                    ) : (
                                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                                    )}
                                </button>
                            ) : (
                                <span aria-hidden="true" className="h-4 w-4 shrink-0" />
                            )}
                            <Link
                                className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5"
                                href={
                                    isArticle
                                        ? node.data.public_id
                                            ? showPublicArticle(node.data.public_id)
                                            : showArticle({ workspace, article: resource })
                                        : showCollection({ workspace, collection: resource })
                                }
                                only={
                                    isArticle && !isTemplate
                                        ? articleNavigationProps(component, pageProps.workspace?.id, workspace.id)
                                        : undefined
                                }
                                onClick={() => select()}
                            >
                                <span ref={dragHandleRef} className="flex min-w-0 flex-1 items-center gap-1.5">
                                    {isArticle ? (
                                        <ArticleIcon
                                            article={node.data}
                                            uploadUrl={articleIconUrl}
                                            fallbackIcon={hasChildren ? Folder : undefined}
                                            className={
                                                !title.trim() &&
                                                node.data.icon_type !== 'emoji' &&
                                                node.data.icon_type !== 'upload'
                                                    ? 'size-4 shrink-0 text-neutral-400 dark:text-neutral-500'
                                                    : undefined
                                            }
                                        />
                                    ) : (
                                        <CollectionIcon
                                            icon={node.data.icon}
                                            iconType={node.data.icon_type}
                                            uploadUrl={showCollectionIcon.url({ workspace, collection: resource })}
                                        />
                                    )}
                                    <span
                                        className={cn(
                                            'min-w-0 flex-1 truncate',
                                            !title.trim() && 'text-neutral-400 dark:text-neutral-500',
                                        )}
                                    >
                                        {title.trim() ? title : 'Ohne Titel'}
                                    </span>
                                </span>
                            </Link>
                        </div>
                        {!isTemplate &&
                            !isDragging &&
                            (workspace.role === 'owner' || workspace.role === 'editor') &&
                            onCreateChild &&
                            onCreateChildCollection &&
                            onImportChild && (
                                <TreeNodeCreateMenu
                                    article={node.data}
                                    onCreateChild={onCreateChild}
                                    onCreateChildCollection={onCreateChildCollection}
                                    onImport={onImportChild}
                                />
                            )}
                    </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                    {isArticle && (
                        <>
                            <FavoriteMenuItem
                                workspace={workspace}
                                article={resource}
                                onError={() => setFavoriteError(true)}
                            />
                            <ContextMenuSeparator />
                        </>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && onCreateChild && (
                        <ContextMenuItem onClick={() => onCreateChild(node.data)}>
                            <FilePlus2 aria-hidden="true" className="size-4" />
                            {isTemplate ? 'Neue Untervorlage' : 'Neue Unterseite'}
                            {!isTemplate && <DocumentShortcut keys="Alt+N" />}
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && onCreateSibling && (
                        <ContextMenuItem onClick={() => onCreateSibling(node.data)}>
                            <FilePlus2 aria-hidden="true" className="size-4" />
                            Neue Seite
                            <DocumentShortcut keys="⇧+Alt+N" />
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') &&
                        isArticle &&
                        onCreateChildCollection && (
                            <ContextMenuItem onClick={() => onCreateChildCollection(node.data)}>
                                <Database aria-hidden="true" className="size-4" />
                                Neue Sammlung
                                <DocumentShortcut keys="Alt+C" />
                            </ContextMenuItem>
                        )}
                    <ContextMenuItem
                        render={
                            <a
                                href={
                                    isArticle
                                        ? node.data.public_id
                                            ? showPublicArticle.url(node.data.public_id)
                                            : showArticle.url({ workspace, article: resource })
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
                    {isArticle && onCopyPath && (
                        <ContextMenuItem onClick={() => onCopyPath(node.data)}>
                            <Copy aria-hidden="true" className="size-4" />
                            Pfad kopieren
                        </ContextMenuItem>
                    )}
                    {isArticle && (
                        <ContextMenuItem
                            render={
                                <Link
                                    href={printArticle.url(
                                        { workspace, article: resource },
                                        { query: { return_to: currentUrl } },
                                    )}
                                />
                            }
                        >
                            <Printer aria-hidden="true" className="size-4" />
                            Drucken
                            <DocumentShortcut keys="P" />
                        </ContextMenuItem>
                    )}
                    {isArticle && (workspace.role === 'owner' || workspace.role === 'editor') && (
                        <ContextMenuItem
                            onClick={() =>
                                requestDocumentSmoothing({
                                    workspace: workspace.slug,
                                    article: resource.id,
                                    url: node.data.public_id
                                        ? showPublicArticle.url(node.data.public_id)
                                        : showArticle.url({ workspace, article: resource }),
                                })
                            }
                        >
                            <Sparkles aria-hidden="true" className="size-4" /> Text glätten
                        </ContextMenuItem>
                    )}

                    {isArticle && !isTemplate && (workspace.role === 'owner' || workspace.role === 'editor') && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => setIsShareDialogOpen(true), 0)}>
                            <Share2 aria-hidden="true" className="size-4" />
                            Teilen
                        </ContextMenuItem>
                    )}
                    {isArticle && !isTemplate && (workspace.role === 'owner' || workspace.role === 'editor') && (
                        <ContextMenuItem
                            onClick={() => router.post(storeTemplate.url({ workspace }), { source_id: resource.id })}
                        >
                            <FileStack aria-hidden="true" className="size-4" />
                            Aus dieser Seite Vorlage machen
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
                    {onMove && (
                        <ContextMenuItem onClick={() => onMove(node.data)}>
                            <FolderInput aria-hidden="true" className="size-4" />
                            Verschieben …{isArticle && <DocumentShortcut keys="Alt+M" />}
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && (
                        <ContextMenuItem onClick={() => setIsRenameDialogOpen(true)}>
                            <Pencil aria-hidden="true" className="size-4" />
                            Umbenennen
                            {isArticle && <DocumentShortcut keys="Alt+U" />}
                        </ContextMenuItem>
                    )}
                    {(workspace.role === 'owner' || workspace.role === 'editor') && isArticle && (
                        <ContextMenuItem onClick={() => window.setTimeout(() => setIsIconDialogOpen(true), 0)}>
                            <PencilLine aria-hidden="true" className="size-4" />
                            Icon ändern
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
            <Dialog open={favoriteError} onOpenChange={setFavoriteError}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Angepinntes konnte nicht aktualisiert werden</DialogTitle>
                        <DialogDescription>Bitte versuche es erneut.</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>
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
            {isArticle && isShareDialogOpen && (
                <ShareArticleDialog article={resource} workspace={workspace} open onOpenChange={setIsShareDialogOpen} />
            )}
            {isArticle && isIconDialogOpen && (
                <IconSelector
                    article={resource}
                    workspace={workspace}
                    open
                    onOpenChange={setIsIconDialogOpen}
                    showTrigger={false}
                />
            )}
        </>
    );
};

export default TreeNode;
