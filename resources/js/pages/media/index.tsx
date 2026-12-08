import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ImageOff, Search, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { folderFromUrl, folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showArticle } from '@/routes/articles';
import { destroy, move, preview, upload } from '@/routes/media';

interface MediaAsset {
    kind: 'asset' | 'cover';
    id: number;
    name: string;
    mime_type: string | null;
    size: number | null;
    created_at: string;
    usages: { id: number; title: string; deleted: boolean }[];
    folder_id: number | null;
}

interface Props {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    assets: MediaAsset[];
    folders: MediaFolder[];
}

export default function MediaIndex({ workspace, workspaces, articles, assets, folders }: Props) {
    const [search, setSearch] = useState('');
    const selectedFolder = folderFromUrl(usePage().url);
    // biome-ignore lint/correctness/useExhaustiveDependencies: a new folder selection clears the global search.
    useEffect(() => setSearch(''), [selectedFolder]);
    const [deleteError, setDeleteError] = useState('');
    const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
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
        const onError = () => setDeleteError('Verschieben nicht möglich. Prüfe den Zielordner.');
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

    return (
        <>
            <Head title="Medien" />
            <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
                <section className="mx-auto max-w-6xl px-6 py-10 sm:px-10">
                    <div className="flex flex-wrap items-end justify-between gap-5">
                        <div className="space-y-1">
                            <h1 className="text-2xl font-semibold tracking-tight">Medien</h1>
                            <p className="text-sm text-muted-foreground">Bilder aus diesem Workspace.</p>
                        </div>
                        {workspace.role !== 'viewer' && (
                            <>
                                <input
                                    ref={fileInput}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="sr-only"
                                    aria-label="Bilddatei auswählen"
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
                                    {form.processing ? 'Wird hochgeladen …' : 'Bild hochladen'}
                                </Button>
                            </>
                        )}
                        <div className="relative w-full sm:max-w-xs">
                            <Search
                                aria-hidden="true"
                                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                                aria-label="Medien durchsuchen"
                                className="pl-9"
                                placeholder="Medien durchsuchen …"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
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
                    <p className="mt-8 text-sm font-medium text-muted-foreground">
                        {typeof selectedFolder === 'number'
                            ? folderPath(folders, selectedFolder)
                            : selectedFolder === 'unfiled'
                              ? 'Unsortiert'
                              : 'Alle Medien'}
                    </p>
                    <div className="mt-4">
                        {filtered.length === 0 ? (
                            <div className="mt-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
                                <ImageOff aria-hidden="true" className="size-8" />
                                <p className="text-sm">
                                    {query ? 'Keine passenden Medien gefunden.' : 'Noch keine Medien vorhanden.'}
                                </p>
                            </div>
                        ) : (
                            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                                {filtered.map((asset) => {
                                    const imageUrl = preview.url({ workspace, mediaAsset: asset.id });
                                    return (
                                        <li
                                            key={`${asset.kind}-${asset.id}`}
                                            className="min-w-0 overflow-hidden rounded-lg border bg-card"
                                            draggable={workspace.role !== 'viewer'}
                                            onDragStart={(event) =>
                                                event.dataTransfer.setData(
                                                    'application/x-media-item',
                                                    JSON.stringify({ kind: 'asset', id: asset.id }),
                                                )
                                            }
                                        >
                                            <a
                                                href={imageUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="block overflow-hidden bg-muted"
                                                aria-label={`${asset.name} öffnen`}
                                            >
                                                <img
                                                    src={preview.url(
                                                        { workspace, mediaAsset: asset.id },
                                                        { query: { size: 'thumb' } },
                                                    )}
                                                    alt=""
                                                    loading="lazy"
                                                    draggable={false}
                                                    className="aspect-video w-full object-cover transition-transform hover:scale-105"
                                                />
                                            </a>
                                            <div className="space-y-1 p-3">
                                                <p className="truncate text-sm font-medium" title={asset.name}>
                                                    {asset.name}
                                                </p>
                                                {query && (
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {folderPath(folders, asset.folder_id)}
                                                    </p>
                                                )}
                                                {workspace.role !== 'viewer' && (
                                                    <label className="block text-xs text-muted-foreground">
                                                        Ordner
                                                        <select
                                                            aria-label={`${asset.name} verschieben`}
                                                            className="mt-1 w-full rounded-md border bg-background p-1 text-foreground"
                                                            value={asset.folder_id ?? ''}
                                                            onChange={(event) =>
                                                                moveItem(
                                                                    'asset',
                                                                    asset.id,
                                                                    event.target.value
                                                                        ? Number(event.target.value)
                                                                        : null,
                                                                )
                                                            }
                                                        >
                                                            <option value="">Unsortiert</option>
                                                            {folders.map((item) => (
                                                                <option key={item.id} value={item.id}>
                                                                    {folderPath(folders, item.id)}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>
                                                )}
                                                {asset.usages.length > 0 && (
                                                    <button
                                                        type="button"
                                                        className="text-left text-xs text-muted-foreground underline-offset-2 hover:underline"
                                                        onClick={() => {
                                                            setUsageSearch('');
                                                            setSelectedAssetId(asset.id);
                                                        }}
                                                    >
                                                        {asset.usages.length === 1
                                                            ? 'In 1 Artikel verwendet'
                                                            : `In ${asset.usages.length} Artikeln verwendet`}
                                                    </button>
                                                )}
                                                {workspace.role !== 'viewer' && (
                                                    <Button
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        type="button"
                                                        title={
                                                            asset.usages.length
                                                                ? 'Medium wird noch verwendet'
                                                                : 'Medium löschen'
                                                        }
                                                        aria-label={`${asset.name} löschen`}
                                                        disabled={asset.usages.length > 0}
                                                        onClick={() => {
                                                            if (window.confirm(`„${asset.name}“ endgültig löschen?`)) {
                                                                setDeleteError('');
                                                                router.delete(
                                                                    destroy.url({
                                                                        workspace,
                                                                        mediaAsset: asset.id,
                                                                    }),
                                                                    {
                                                                        preserveScroll: true,
                                                                        onError: (errors) =>
                                                                            setDeleteError(
                                                                                errors.media ??
                                                                                    'Das Medium konnte nicht gelöscht werden.',
                                                                            ),
                                                                    },
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        <Trash2 />
                                                    </Button>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </section>
                <Dialog
                    open={selectedAssetId !== null && !!selectedAsset}
                    onOpenChange={(open) => {
                        if (!open) setSelectedAssetId(null);
                    }}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Verwendet in</DialogTitle>
                            <DialogDescription>{selectedAsset?.name}</DialogDescription>
                        </DialogHeader>
                        <Input
                            aria-label="Artikel durchsuchen"
                            placeholder="Artikel durchsuchen …"
                            value={usageSearch}
                            onChange={(event) => setUsageSearch(event.target.value)}
                        />
                        <ul className="max-h-80 space-y-1 overflow-y-auto">
                            {filteredUsages.map((usage) => (
                                <li key={usage.id} className="rounded-md px-2 py-1.5 text-sm">
                                    {usage.deleted ? (
                                        <span className="text-muted-foreground">{usage.title} (Papierkorb)</span>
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
                                <li className="px-2 py-1.5 text-sm text-muted-foreground">
                                    Keine passenden Artikel gefunden.
                                </li>
                            )}
                        </ul>
                    </DialogContent>
                </Dialog>
            </WorkspaceShell>
        </>
    );
}
