import { Link, usePage } from '@inertiajs/react';
import { Folder } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import {
    Breadcrumb,
    BreadcrumbEllipsis,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CollectionIcon } from '@/components/views/CollectionIcon';
import { colorStyle } from '@/lib/color-palette';
import { show as showArticle } from '@/routes/articles';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { show as showCollection } from '@/routes/collections';
import { show as showCollectionIcon } from '@/routes/collections/icon';
import { show as workspaceShow } from '@/routes/workspaces';
import { articleNavigationProps } from './navigationPath';
import type { ArticleTreeItem, WorkspaceSummary } from './types';
import { WorkspaceIcon } from './WorkspaceIcon';

type Resource = Pick<ArticleTreeItem, 'icon' | 'icon_type'> & { id: number };
type Crumb = { title: string; icon: ReactNode; href?: string; only?: string[] };
type Props = {
    workspace: WorkspaceSummary;
    navigationPath: ArticleTreeItem[];
    isCollectionPage: boolean;
    articleTitle?: string;
};

const itemStyle = 'flex min-w-0 items-center gap-1.5';
const iconStyle = 'flex size-4 shrink-0 items-center justify-center object-contain';

function CrumbLabel({ title, icon }: Crumb) {
    return (
        <>
            {icon}
            <span className="truncate">{title}</span>
        </>
    );
}

export function WorkspaceBreadcrumbs({ workspace, navigationPath, isCollectionPage, articleTitle }: Props) {
    const { component, props } = usePage<{ workspace?: WorkspaceSummary; article?: Resource; collection?: Resource }>();
    const home: Crumb = {
        title: workspace.name,
        icon: (
            <span className="relative shrink-0">
                <WorkspaceIcon workspace={workspace} className={iconStyle} />
                {workspace.color && (
                    <span
                        aria-hidden
                        className={`absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full ring-1 ring-background ${colorStyle(workspace.color).dot}`}
                    />
                )}
            </span>
        ),
        href: workspace.role ? workspaceShow.url(workspace) : undefined,
    };
    const parents: Crumb[] = [home];
    const last = navigationPath.at(-1);
    const currentNode = last?.type === 'article' || isCollectionPage ? last : undefined;
    function iconFor(
        type: ArticleTreeItem['type'],
        id: number | undefined,
        model: Pick<Resource, 'icon' | 'icon_type'>,
        folder = false,
    ) {
        return type === 'collection' ? (
            <CollectionIcon
                icon={model.icon}
                iconType={model.icon_type}
                uploadUrl={id ? showCollectionIcon.url({ workspace, collection: id }) : undefined}
                className={iconStyle}
            />
        ) : (
            <ArticleIcon
                article={model}
                fallbackIcon={folder ? Folder : undefined}
                uploadUrl={id ? showArticleIcon.url({ workspace, article: id }) : undefined}
                className={iconStyle}
            />
        );
    }

    for (const node of navigationPath) {
        if (node === currentNode) break;
        const id = node.resource_id;
        const article = node.type === 'article';
        parents.push({
            title: node.title || 'Unbenannt',
            icon: iconFor(node.type, id, node, true),
            href: article
                ? showArticle.url({ workspace, article: id })
                : showCollection.url({ workspace, collection: id }),
            only: article ? articleNavigationProps(component, props.workspace?.id, workspace.id) : undefined,
        });
    }

    const resource = isCollectionPage ? props.collection : props.article;
    const current: Crumb | null =
        currentNode || articleTitle !== undefined
            ? {
                  title: articleTitle || currentNode?.title || 'Unbenannt',
                  icon: iconFor(
                      isCollectionPage ? 'collection' : 'article',
                      resource?.id ?? currentNode?.resource_id,
                      resource ?? currentNode ?? {},
                      !!currentNode?.children.length,
                  ),
              }
            : null;

    const deep = parents.length > 3;
    return (
        <Breadcrumb aria-label="Breadcrumb" className="@container min-w-0 flex-1 overflow-hidden">
            <BreadcrumbList className="flex-nowrap gap-1.5 sm:gap-1.5">
                {current && (
                    <BreadcrumbItem className={deep ? 'shrink-0' : 'shrink-0 @md:hidden'}>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                aria-label="Übergeordnete Seiten"
                                className="rounded p-1 hover:bg-muted hover:text-foreground"
                            >
                                <BreadcrumbEllipsis />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-max max-w-[min(22rem,85vw)]">
                                {parents.map((parent) => (
                                    <DropdownMenuItem
                                        key={parent.href ?? 'workspace'}
                                        disabled={!parent.href}
                                        render={
                                            parent.href ? <Link href={parent.href} only={parent.only} /> : undefined
                                        }
                                    >
                                        <CrumbLabel {...parent} />
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </BreadcrumbItem>
                )}
                {!deep &&
                    parents.map((parent, index) => (
                        <Fragment key={parent.href ?? 'workspace'}>
                            {index > 0 && <BreadcrumbSeparator className="hidden shrink-0 @md:block" />}
                            <BreadcrumbItem
                                className={current ? 'hidden min-w-0 max-w-[22%] @md:inline-flex' : 'min-w-0'}
                            >
                                {parent.href ? (
                                    <BreadcrumbLink
                                        render={<Link href={parent.href} only={parent.only} />}
                                        className={itemStyle}
                                        title={parent.title}
                                    >
                                        <CrumbLabel {...parent} />
                                    </BreadcrumbLink>
                                ) : (
                                    <CrumbLabel {...parent} />
                                )}
                            </BreadcrumbItem>
                        </Fragment>
                    ))}
                {current && (
                    <>
                        <BreadcrumbSeparator className="shrink-0" />
                        <BreadcrumbItem className="min-w-0">
                            <BreadcrumbPage className={`${itemStyle} font-medium`} title={current.title}>
                                <CrumbLabel {...current} />
                            </BreadcrumbPage>
                        </BreadcrumbItem>
                    </>
                )}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
