import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { FileText, Search, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilesTable, type WorkspaceFile } from '@/components/files/FilesTable';
import { folderFromUrl, folderPath, type MediaFolder } from '@/components/media/FolderTree';
import { LibraryRenameDialog } from '@/components/media/LibraryRenameDialog';
import { Button } from '@/components/ui/button';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { show as showArticle } from '@/routes/articles';
import { destroy, move, rename, store } from '@/routes/files';

type Props = {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    files: WorkspaceFile[];
    folders: MediaFolder[];
    acceptedExtensions: string[];
};

export default function FilesIndex({ workspace, workspaces, articles, files, folders, acceptedExtensions }: Props) {
    const { t: tLib } = useTranslation('library');
    const ask = useConfirmation();
    const [renaming, setRenaming] = useState<WorkspaceFile | null>(null);

    const selectedFolder = folderFromUrl(usePage().url);
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    const [selectedFile, setSelectedFile] = useState<WorkspaceFile | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const form = useForm<{ file: File | null; folder_id: number | null }>({ file: null, folder_id: null });
    useEffect(() => setSearch(''), [selectedFolder]);
    const query = search.trim().toLocaleLowerCase();
    const filtered = files.filter((file) =>
        query
            ? file.original_name.toLocaleLowerCase().includes(query)
            : selectedFolder === 'all' || file.folder_id === (selectedFolder === 'unfiled' ? null : selectedFolder),
    );
    const canEdit = workspace.role !== 'viewer';
    function moveFile(file: WorkspaceFile, folderId: number | null) {
        setError('');
        router.patch(
            move.url({ workspace, workspaceFile: file.id }),
            { folder_id: folderId },
            { preserveScroll: true, onError: () => setError(tLib('moveFileError')) },
        );
    }
    async function deleteFile(file: WorkspaceFile) {
        if (!(await ask(tLib('deleteAsset', { name: file.original_name })))) return;
        setError('');
        router.delete(destroy.url({ workspace, workspaceFile: file.id }), {
            preserveScroll: true,
            onError: (errors) => setError(errors.file ?? tLib('deleteFileError')),
        });
    }
    return (
        <>
            <Head title={tLib('files')} />
            <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
                <section className="mx-auto max-w-6xl px-6 py-10 sm:px-10">
                    <div className="flex flex-wrap items-end justify-between gap-5">
                        <div className="space-y-1">
                            <h1 className="text-2xl font-semibold tracking-tight">{tLib('files')}</h1>
                            <p className="text-sm text-muted-foreground">{tLib('filesDescription')}</p>
                            <p className="text-xs text-muted-foreground">{tLib('formats')}</p>
                        </div>
                        {canEdit && (
                            <>
                                <input
                                    ref={input}
                                    type="file"
                                    accept={acceptedExtensions.map((extension) => `.${extension}`).join(',')}
                                    className="sr-only"
                                    aria-label={tLib('selectFile')}
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (!file) return;
                                        setError('');
                                        form.transform(() => ({
                                            file,
                                            folder_id: typeof selectedFolder === 'number' ? selectedFolder : null,
                                        }));
                                        form.post(store.url({ workspace }), {
                                            forceFormData: true,
                                            preserveScroll: true,
                                            onFinish: () => {
                                                if (input.current) input.current.value = '';
                                            },
                                            onError: (errors) => {
                                                if (!errors.file) setError(tLib('uploadError'));
                                            },
                                        });
                                    }}
                                />
                                <Button type="button" disabled={form.processing} onClick={() => input.current?.click()}>
                                    <Upload />
                                    {form.processing ? tLib('uploading') : tLib('uploadFile')}
                                </Button>
                            </>
                        )}
                        <div className="relative w-full sm:max-w-xs">
                            <Search
                                aria-hidden="true"
                                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                                aria-label={tLib('searchFiles')}
                                className="pl-9"
                                placeholder={tLib('filesHint')}
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                        </div>
                    </div>
                    {form.errors.file && (
                        <p role="alert" className="mt-3 text-sm text-destructive">
                            {form.errors.file}
                        </p>
                    )}
                    {error && (
                        <p role="alert" className="mt-3 text-sm text-destructive">
                            {error}
                        </p>
                    )}
                    <p className="mt-8 text-sm font-medium text-muted-foreground">
                        {typeof selectedFolder === 'number'
                            ? folderPath(folders, selectedFolder)
                            : selectedFolder === 'unfiled'
                              ? tLib('unsorted')
                              : tLib('allFiles')}
                    </p>
                    {filtered.length === 0 ? (
                        <div className="mt-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
                            <FileText aria-hidden="true" className="size-8" />
                            <p className="text-sm">{query ? tLib('noMatchingFiles') : tLib('noFiles')}</p>
                        </div>
                    ) : (
                        <FilesTable
                            files={filtered}
                            folders={folders}
                            workspace={workspace}
                            canEdit={canEdit}
                            onRename={setRenaming}
                            onMove={moveFile}
                            onDelete={deleteFile}
                            onShowUsage={setSelectedFile}
                            onError={setError}
                        />
                    )}
                </section>
                <Dialog
                    open={selectedFile !== null}
                    onOpenChange={(open) => {
                        if (!open) setSelectedFile(null);
                    }}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>{tLib('usedIn')}</DialogTitle>
                            <DialogDescription>{selectedFile?.original_name}</DialogDescription>
                        </DialogHeader>
                        <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
                            {selectedFile?.usages.map((usage) => (
                                <li key={usage.id}>
                                    {usage.deleted ? (
                                        <span className="text-muted-foreground">
                                            {usage.title || tLib('untitled')} {tLib('trash')}
                                        </span>
                                    ) : (
                                        <Link
                                            className="text-primary hover:underline"
                                            href={showArticle.url({ workspace, article: usage.id })}
                                        >
                                            {usage.title || tLib('untitled')}
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </DialogContent>
                </Dialog>
            </WorkspaceShell>
            {renaming && (
                <LibraryRenameDialog
                    name={renaming.original_name}
                    url={rename.url([workspace, renaming.id])}
                    onClose={() => setRenaming(null)}
                />
            )}
        </>
    );
}
