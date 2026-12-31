import { Link, router, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Download, Library, Plus, Settings2, Smile, Upload } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { index as catalogIndex, exportMethod, updateIcon } from '@/routes/catalogs';
import { CatalogIcon } from './CatalogIcon';
import type { CatalogLink } from './catalogNavigation';
import type { WorkspaceSummary } from './types';
import { useSidebarSection } from './useSidebarSection';

const IconSelectorDialog = lazy(() =>
    import('@/components/iconSelector/IconSelectorDialog').then((m) => ({ default: m.IconSelectorDialog })),
);
const CatalogEditor = lazy(() => import('@/components/catalogs/CatalogEditor'));

export function CatalogSidebar({ workspace }: { workspace: WorkspaceSummary }) {
    const { t } = useTranslation('catalog');
    const editable = workspace.role === 'owner' || workspace.role === 'editor';
    const page = usePage<{ catalogNavigation?: CatalogLink[]; active?: string }>();
    const [creatingCatalog, setCreatingCatalog] = useState(false);
    const [catalogsExpanded, setCatalogsExpanded] = useSidebarSection('catalogs');
    const catalogLinks = page.props.catalogNavigation?.filter((link) => link.workspace_id === workspace.id);
    const [editingCode, setEditingCode] = useState<string | null>(null);
    const [iconError, setIconError] = useState('');
    const editing = editable && catalogLinks?.find((link) => link.custom && link.code === editingCode);
    function saveIcon(icon_type: 'emoji' | 'lucide' | null, icon: string | null, icon_color?: string | null) {
        if (!editing) return;
        router.patch(
            updateIcon.url({ workspace, code: editing.code }),
            { icon_type, icon, icon_color: icon_color ?? null },
            {
                only: ['catalogNavigation', 'errors'],
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setEditingCode(null),
                onError: (errors) => setIconError(Object.values(errors).join(' ')),
            },
        );
    }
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
                                    <ChevronDown className="size-3.5 text-muted-foreground" />
                                ) : (
                                    <ChevronRight className="size-3.5 text-muted-foreground" />
                                )}
                            </span>
                            <Library className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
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
            {editing && (
                <Suspense fallback={null}>
                    <IconSelectorDialog
                        open
                        onOpenChange={(open) => {
                            if (!open) setEditingCode(null);
                        }}
                        title={t('icon')}
                        description={editing.name}
                        error={iconError}
                        enableColor
                        currentIcon={editing.icon_type === 'lucide' ? editing.icon : null}
                        initialColor={editing.icon_color}
                        onSelectIcon={saveIcon}
                        preview={
                            editing.icon && (
                                <Button variant="ghost" size="sm" onClick={() => saveIcon(null, null)}>
                                    {t('resetIcon')}
                                </Button>
                            )
                        }
                    />
                </Suspense>
            )}
            {catalogsExpanded && (
                <nav aria-label={t('title')} className="ml-5 grid min-w-0 gap-0.5">
                    {catalogLinks?.map((link) => {
                        const { code, name } = link;
                        const current = currentCatalog === code;
                        const url = (action?: 'settings' | 'import') =>
                            catalogIndex.url({ workspace }, { query: { catalog: code, action } });
                        return (
                            <ContextMenu key={code}>
                                <ContextMenuTrigger
                                    render={
                                        <Link
                                            href={url()}
                                            className="flex min-w-0 items-center gap-1.5 rounded-md py-1 pr-2 pl-[30px] text-sm hover:bg-accent/50 aria-[current=page]:bg-accent"
                                            aria-current={current ? 'page' : undefined}
                                            title={name}
                                        >
                                            <CatalogIcon
                                                link={link}
                                                className="size-4 shrink-0 text-muted-foreground"
                                            />
                                            <span className="truncate">{name}</span>
                                        </Link>
                                    }
                                />
                                <ContextMenuContent>
                                    {editable && (
                                        <>
                                            {link.custom && (
                                                <ContextMenuItem
                                                    onClick={() => {
                                                        setIconError('');
                                                        setEditingCode(code);
                                                    }}
                                                >
                                                    <Smile /> {t('icon')}
                                                </ContextMenuItem>
                                            )}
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
