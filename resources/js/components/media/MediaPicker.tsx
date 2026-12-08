import { ImagePlus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FolderSelection, FolderTree, folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { options, preview } from '@/routes/media';

type Item = { id: number; name: string; folder_id: number | null };

type Props = {
    workspace: { slug: string };
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (asset: Item) => void;
    onUpload: () => void;
};

export function MediaPicker({ workspace, open, onOpenChange, onSelect, onUpload }: Props) {
    const [items, setItems] = useState<Item[] | null>(null);
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    const [folders, setFolders] = useState<MediaFolder[]>([]);
    const [selectedFolder, setSelectedFolder] = useState<FolderSelection>('all');

    useEffect(() => {
        if (!open) return;
        const controller = new AbortController();
        setItems(null);
        setSelectedFolder('all');
        setSearch('');
        setError('');
        fetch(options.url({ workspace: workspace.slug }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { folders: MediaFolder[]; assets: Item[] }) => {
                setFolders(data.folders);
                setItems(data.assets);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError('Die Medienbibliothek konnte nicht geladen werden.');
            });
        return () => controller.abort();
    }, [open, workspace.slug]);

    const query = search.trim().toLocaleLowerCase();
    const visible = items?.filter((item) =>
        query
            ? item.name.toLocaleLowerCase().includes(query)
            : selectedFolder === 'all' || item.folder_id === (selectedFolder === 'unfiled' ? null : selectedFolder),
    );
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Bild auswählen</DialogTitle>
                    <DialogDescription>
                        Wähle ein Bild aus der Medienbibliothek oder lade ein neues hoch.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex gap-2">
                    <div className="relative min-w-0 flex-1">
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
                    <Button variant="outline" type="button" onClick={onUpload}>
                        <ImagePlus /> Hochladen
                    </Button>
                </div>
                <div className="grid max-h-[50vh] gap-4 overflow-hidden sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <div className="max-h-40 overflow-auto sm:max-h-[50vh]">
                        <FolderTree folders={folders} selected={selectedFolder} onSelect={setSelectedFolder} />
                    </div>
                    <div className="overflow-y-auto">
                        {error ? (
                            <p role="alert" className="text-sm text-destructive">
                                {error}
                            </p>
                        ) : items === null ? (
                            <p className="text-sm text-muted-foreground">Medien werden geladen …</p>
                        ) : visible?.length ? (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {visible.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onSelect(item)}
                                        className="min-w-0 overflow-hidden rounded-md border text-left hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        <img
                                            src={preview.url(
                                                { workspace, mediaAsset: item.id },
                                                { query: { size: 'thumb' } },
                                            )}
                                            alt=""
                                            loading="lazy"
                                            className="aspect-video w-full object-cover"
                                        />
                                        <span className="block truncate p-2 text-xs" title={item.name}>
                                            {item.name}
                                        </span>
                                        {query && (
                                            <span className="block truncate px-2 pb-2 text-xs text-muted-foreground">
                                                {folderPath(folders, item.folder_id)}
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {search ? 'Keine passenden Medien gefunden.' : 'Noch keine Medien vorhanden.'}
                            </p>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
