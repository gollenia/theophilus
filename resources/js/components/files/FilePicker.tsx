import { FileText, Search, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type FolderSelection, FolderTree, folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { options, store } from '@/routes/files';

export type PickerFile = { id: number; original_name: string; folder_id: number | null; size: number };

export function FilePicker({
    workspace,
    open,
    onOpenChange,
    onSelect,
}: {
    workspace: { slug: string };
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (file: PickerFile) => void;
}) {
    const [files, setFiles] = useState<PickerFile[] | null>(null);
    const [folders, setFolders] = useState<MediaFolder[]>([]);
    const [extensions, setExtensions] = useState<string[]>([]);
    const [selected, setSelected] = useState<FolderSelection>('all');
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const uploadController = useRef<AbortController | null>(null);
    useEffect(() => {
        if (!open) return;
        const controller = new AbortController();
        setFiles(null);
        setSelected('all');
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
            .then((data: { folders: MediaFolder[]; files: PickerFile[]; acceptedExtensions: string[] }) => {
                setFiles(data.files);
                setFolders(data.folders);
                setExtensions(data.acceptedExtensions);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError('Die Dateibibliothek konnte nicht geladen werden.');
            });
        return () => {
            controller.abort();
            uploadController.current?.abort();
        };
    }, [open, workspace.slug]);
    const query = search.trim().toLocaleLowerCase();
    const visible = files?.filter((file) =>
        query
            ? file.original_name.toLocaleLowerCase().includes(query)
            : selected === 'all' || file.folder_id === (selected === 'unfiled' ? null : selected),
    );
    async function upload(file: File) {
        setError('');
        setUploading(true);
        const controller = new AbortController();
        uploadController.current = controller;
        const data = new FormData();
        data.append('file', file);
        if (typeof selected === 'number') data.append('folder_id', String(selected));
        try {
            const response = await fetch(store.url({ workspace }), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: data,
                signal: controller.signal,
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.errors?.file?.[0] ?? 'Die Datei konnte nicht hochgeladen werden.');
            }
            const result = (await response.json()) as PickerFile;
            if (!controller.signal.aborted) onSelect(result);
        } catch (reason) {
            if (!controller.signal.aborted)
                setError(reason instanceof Error ? reason.message : 'Die Datei konnte nicht hochgeladen werden.');
        } finally {
            if (uploadController.current === controller) uploadController.current = null;
            setUploading(false);
        }
    }
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Datei auswählen</DialogTitle>
                    <DialogDescription>Wähle eine Datei aus dem Workspace oder lade eine neue hoch.</DialogDescription>
                </DialogHeader>
                <div className="flex gap-2">
                    <div className="relative min-w-0 flex-1">
                        <Search
                            aria-hidden="true"
                            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            aria-label="Dateien durchsuchen"
                            className="pl-9"
                            placeholder="Dateien durchsuchen …"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>
                    <input
                        ref={fileInput}
                        type="file"
                        className="sr-only"
                        aria-label="Datei hochladen"
                        accept={extensions.map((extension) => `.${extension}`).join(',')}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) void upload(file);
                        }}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        disabled={uploading || files === null}
                        onClick={() => fileInput.current?.click()}
                    >
                        <Upload />
                        {uploading ? 'Wird hochgeladen …' : 'Hochladen'}
                    </Button>
                </div>
                <div className="grid max-h-[50vh] gap-4 overflow-hidden sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <div className="max-h-40 overflow-auto sm:max-h-[50vh]">
                        <FolderTree
                            folders={folders}
                            selected={selected}
                            onSelect={setSelected}
                            allLabel="Alle Dateien"
                            ariaLabel="Dateiordner"
                            dragType="application/x-workspace-file"
                        />
                    </div>
                    <div className="overflow-y-auto">
                        {error && (
                            <p role="alert" className="mb-2 text-sm text-destructive">
                                {error}
                            </p>
                        )}
                        {files === null ? (
                            !error && <p className="text-sm text-muted-foreground">Dateien werden geladen …</p>
                        ) : visible?.length ? (
                            <div className="space-y-1">
                                {visible.map((file) => (
                                    <button
                                        key={file.id}
                                        type="button"
                                        disabled={uploading}
                                        className="flex w-full min-w-0 items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                                        onClick={() => onSelect(file)}
                                    >
                                        <FileText
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-muted-foreground"
                                        />
                                        <span className="min-w-0 flex-1 truncate">
                                            {file.original_name}
                                            {query && (
                                                <span className="block truncate text-xs text-muted-foreground">
                                                    {folderPath(folders, file.folder_id)}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {search ? 'Keine passenden Dateien gefunden.' : 'Noch keine Dateien vorhanden.'}
                            </p>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
