import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Download, Library, Plus, Settings2, Upload } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { index as catalogIndex, exportMethod } from '@/routes/catalogs';
import type { CatalogLink } from './catalogNavigation';
import type { WorkspaceSummary } from './types';
import { useSidebarSection } from './useSidebarSection';

const CatalogEditor = lazy(() => import('@/components/catalogs/CatalogEditor'));

export function CatalogSidebar({ workspace }: { workspace: WorkspaceSummary }) {
    const { t } = useTranslation('catalog');
    const editable = workspace.role === 'owner' || workspace.role === 'editor';
    const page = usePage<{ catalogNavigation?: CatalogLink[]; active?: string }>();
    const [creatingCatalog, setCreatingCatalog] = useState(false);
    const [catalogsExpanded, setCatalogsExpanded] = useSidebarSection('catalogs');
    const catalogLinks = page.props.catalogNavigation?.filter((link) => link.workspace_id === workspace.id);
    const currentCatalog = page.component === 'catalogs/index' ? page.props.active : undefined;
    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger
                    render={
                        <button
                            type="button"
                            className="mt-2 flex w-full items-center gap-1.5 rounded-md py-1 text-sm hover:bg-accent/50"
                            aria-expanded={catalogsExpanded}
                            onClick={() => setCatalogsExpanded(!catalogsExpanded)}
                        >
                            <span className="flex w-6 justify-center" aria-hidden="true">
                                {catalogsExpanded ? (
                                    <ChevronDown className="size-4" />
                                ) : (
                                    <ChevronRight className="size-4" />
                                )}
                            </span>
                            <Library className="size-4" aria-hidden="true" />
                            {t('title')}
                        </button>
                    }
                />
                {editable && (
                    <ContextMenuContent>
                        <ContextMenuItem onClick={() => setCreatingCatalog(true)}>
                            <Plus /> {t('new')}
                        </ContextMenuItem>
                    </ContextMenuContent>
                )}
            </ContextMenu>
            {creatingCatalog && editable && (
                <Suspense fallback={null}>
                    <CatalogEditor mode="new" workspace={workspace} close={() => setCreatingCatalog(false)} />
                </Suspense>
            )}
            {catalogsExpanded && (
                <nav aria-label={t('title')} className="ml-6 grid min-w-0 gap-0.5">
                    {catalogLinks?.map(({ code, name }) => {
                        const current = currentCatalog === code;
                        const url = (action?: 'settings' | 'import') =>
                            catalogIndex.url({ workspace }, { query: { catalog: code, action } });
                        return (
                            <ContextMenu key={code}>
                                <ContextMenuTrigger
                                    render={
                                        <Link
                                            href={url()}
                                            className="truncate rounded-md px-2 py-1 text-sm hover:bg-accent/50 aria-[current=page]:bg-accent"
                                            aria-current={current ? 'page' : undefined}
                                            title={name}
                                        >
                                            {name}
                                        </Link>
                                    }
                                />
                                <ContextMenuContent>
                                    {editable && (
                                        <>
                                            <ContextMenuItem
                                                render={
                                                    <Link
                                                        href={url('settings')}
                                                        preserveScroll={current}
                                                        preserveState={current}
                                                    />
                                                }
                                            >
                                                <Settings2 /> {t('fields')}
                                            </ContextMenuItem>
                                            <ContextMenuItem
                                                render={
                                                    <Link
                                                        href={url('import')}
                                                        preserveScroll={current}
                                                        preserveState={current}
                                                    />
                                                }
                                            >
                                                <Upload /> {t('import')}
                                            </ContextMenuItem>
                                        </>
                                    )}
                                    {['json', 'csv'].map((format) => (
                                        <ContextMenuItem
                                            key={format}
                                            render={<a href={exportMethod.url({ workspace, code, format })} download />}
                                        >
                                            <Download /> {t(format === 'csv' ? 'exportCsv' : 'exportJson')}
                                        </ContextMenuItem>
                                    ))}
                                </ContextMenuContent>
                            </ContextMenu>
                        );
                    })}
                </nav>
            )}
        </>
    );
}
