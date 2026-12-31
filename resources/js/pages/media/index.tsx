import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ImageOff, LayoutGrid, List, Search, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { folderFromUrl, folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { LibraryRenameDialog } from '@/components/media/LibraryRenameDialog';
import { type MediaAsset, MediaAssetCard } from '@/components/media/MediaAssetCard';
import { MediaLightbox } from '@/components/media/MediaLightbox';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showArticle } from '@/routes/articles';
import { destroy, move, rename, upload } from '@/routes/media';

interface Props {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    assets: MediaAsset[];
    folders: MediaFolder[];
}

export default function MediaIndex({ workspace, workspaces, articles, assets, folders }: Props) {
    const { t: tLib } = useTranslation('library');
    const ask = useConfirmation();
    const [renaming, setRenaming] = useState<MediaAsset | null>(null);

    const [search, setSearch] = useState('');
    const [view, setView] = useState<'grid' | 'table'>(() => {
        try {
            return window.localStorage.getItem('media-view') === 'table' ? 'table' : 'grid';
        } catch {
            return 'grid';
        }
    });
    const selectedFolder = folderFromUrl(usePage().url);
    useEffect(() => setSearch(''), [selectedFolder]);
    const [deleteError, setDeleteError] = useState('');
    const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
    const [lightboxAssetId, setLightboxAssetId] = useState<number | null>(null);
    const [usageSearch, setUsageSearch] = useState('');
    const fileInput = useRef<HTMLInputElement>(null);
    const form = useForm<{ image: File | null; folder_id: number | null }>({ image: null, folder_id: null });
    const query = search.trim().toLocaleLowerCase();
    const filtered = assets.filter((asset) =>
        query
            ? `${asset.name} ${asset.usages.map((usage) => usage.title).join(' ')}`.toLocaleLowerCase().includes(query)
            : selectedFolder === 'all' || asset.folder_id === (selectedFolder === 'unfiled' ? null : selectedFolder),
    );
    function moveItem(kind: 'asset' | 'folder', id: number, folderId: number | null) {
        setDeleteError('');
        const onError = () => setDeleteError(tLib('moveError'));
        if (kind === 'asset')
            router.patch(
                move.url({ workspace, mediaAsset: id }),
                { folder_id: folderId },
                { preserveScroll: true, onError },
            );
    }
    const selectedAsset = assets.find((asset) => asset.id === selectedAssetId);
    const filteredUsages =
        selectedAsset?.usages.filter((usage) =>
            usage.title.toLocaleLowerCase().includes(usageSearch.trim().toLocaleLowerCase()),
        ) ?? [];
    const items = filtered.map((asset) => (
        <MediaAssetCard
            key={asset.id}
            asset={asset}
            workspace={workspace}
            folders={folders}
            showFolder={!!query}
            view={view}
            onOpen={() => setLightboxAssetId(asset.id)}
            onRename={() => setRenaming(asset)}
            onMove={(folderId) => moveItem('asset', asset.id, folderId)}
            onUsage={() => {
                setUsageSearch('');
                setSelectedAssetId(asset.id);
            }}
            onDelete={async () => {
                if (!(await ask(tLib('deleteAsset', { name: asset.name })))) return;
                setDeleteError('');
                router.delete(destroy.url({ workspace, mediaAsset: asset.id }), {
                    preserveScroll: true,
                    onError: (errors) => setDeleteError(errors.media ?? tLib('deleteMediaError')),
                });
            }}
        />
    ));
    const changeView = (next: 'grid' | 'table') => {
        setView(next);
        try {
            window.localStorage.setItem('media-view', next);
        } catch {
            // The selected view remains available for the current page visit.
        }
    };

    return (
        <>
            <Head title={tLib('media')} />
            <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
                <section className="mx-auto max-w-6xl px-6 py-10 sm:px-10">
                    <div className="flex flex-wrap items-end justify-between gap-5">
                        <div className="space-y-1">
                            <h1 className="text-2xl font-semibold tracking-tight">{tLib('media')}</h1>
                        </div>
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                                <Search
                                    aria-hidden="true"
                                    className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                />
                                <Input
                                    aria-label={tLib('searchMedia')}
                                    className="pl-9"
                                    placeholder={tLib('mediaHint')}
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                />
                            </div>
                            {workspace.role !== 'viewer' && (
                                <>
                                    <input
                                        ref={fileInput}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="sr-only"
                                        aria-label={tLib('chooseImageFile')}
                                        onChange={(event) => {
                                            const file = event.target.files?.[0];
                                            if (!file) return;
                                            form.transform(() => ({
                                                image: file,
                                                folder_id: typeof selectedFolder === 'number' ? selectedFolder : null,
                                            }));
                                            form.post(upload.url({ workspace }), {
                                                forceFormData: true,
                                                preserveScroll: true,
                                                onFinish: () => {
                                                    if (fileInput.current) fileInput.current.value = '';
                                                },
                                            });
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        disabled={form.processing}
                                        onClick={() => fileInput.current?.click()}
                                    >
                                        <Upload />
                                        {form.processing ? tLib('uploading') : tLib('uploadImage')}
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    {form.errors.image && (
                        <p role="alert" className="mt-3 text-sm text-destructive">
                            {form.errors.image}
                        </p>
                    )}
                    {deleteError && (
                        <p role="alert" className="mt-3 text-sm text-destructive">
                            {deleteError}
                        </p>
                    )}
                    <div className="mt-8 flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-muted-foreground">
                            {typeof selectedFolder === 'number'
                                ? folderPath(folders, selectedFolder)
                                : selectedFolder === 'unfiled'
                                  ? tLib('unsorted')
                                  : tLib('allMedia')}
                        </p>
                        <ButtonGroup aria-label={tLib('chooseView')}>
                            <Button
                                type="button"
                                size="icon-sm"
                                variant={view === 'grid' ? 'secondary' : 'outline'}
                                aria-label={tLib('gridView')}
                                aria-pressed={view === 'grid'}
                                onClick={() => changeView('grid')}
                            >
                                <LayoutGrid />
                            </Button>
                            <Button
                                type="button"
                                size="icon-sm"
                                variant={view === 'table' ? 'secondary' : 'outline'}
                                aria-label={tLib('tableView')}
                                aria-pressed={view === 'table'}
                                onClick={() => changeView('table')}
                            >
                                <List />
                            </Button>
                        </ButtonGroup>
                    </div>
                    <div className="mt-4">
                        {filtered.length === 0 ? (
                            <div className="mt-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
                                <ImageOff aria-hidden="true" className="size-8" />
                                <p className="text-sm">{query ? tLib('noMatchingMedia') : tLib('noMedia')}</p>
                            </div>
                        ) : view === 'grid' ? (
                            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{items}</ul>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-neutral-300 dark:border-neutral-700">
                                <table className="w-full text-left text-sm">
                                    <thead className="text-xs text-muted-foreground">
                                        <tr>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('name')}
                                            </th>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('folder')}
                                            </th>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('type')}
                                            </th>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('size')}
                                            </th>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('uploaded')}
                                            </th>
                                            <th scope="col" className="px-3 py-3 font-medium">
                                                {tLib('used')}
                                            </th>
                                            <th scope="col" className="px-2 py-3">
                                                <span className="sr-only">{tLib('actions')}</span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>{items}</tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </section>
                {lightboxAssetId !== null && filtered.some((asset) => asset.id === lightboxAssetId) && (
                    <MediaLightbox
                        assets={filtered}
                        initialAssetId={lightboxAssetId}
                        workspace={workspace}
                        onClose={() => setLightboxAssetId(null)}
                    />
                )}
                <Dialog
                    open={selectedAssetId !== null && !!selectedAsset}
                    onOpenChange={(open) => {
                        if (!open) setSelectedAssetId(null);
                    }}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>{tLib('usedIn')}</DialogTitle>
                            <DialogDescription>{selectedAsset?.name}</DialogDescription>
                        </DialogHeader>
                        <Input
                            aria-label={tLib('searchArticles')}
                            placeholder={tLib('articlesHint')}
                            value={usageSearch}
                            onChange={(event) => setUsageSearch(event.target.value)}
                        />
                        <ul className="max-h-80 space-y-1 overflow-y-auto">
                            {filteredUsages.map((usage) => (
                                <li key={usage.id} className="rounded-md px-2 py-1.5 text-sm">
                                    {usage.deleted ? (
                                        <span className="text-muted-foreground">
                                            {usage.title} {tLib('trash')}
                                        </span>
                                    ) : (
                                        <Link
                                            className="block hover:underline"
                                            href={showArticle.url({ workspace, article: usage.id })}
                                        >
                                            {usage.title}
                                        </Link>
                                    )}
                                </li>
                            ))}
                            {filteredUsages.length === 0 && (
                                <li className="px-2 py-1.5 text-sm text-muted-foreground">{tLib('noArticles')}</li>
                            )}
                        </ul>
                    </DialogContent>
                </Dialog>
            </WorkspaceShell>
            {renaming && (
                <LibraryRenameDialog
                    name={renaming.name}
                    url={rename.url([workspace, renaming.id])}
                    onClose={() => setRenaming(null)}
                />
            )}
        </>
    );
}
