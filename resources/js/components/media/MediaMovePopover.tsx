import { Check, Folder, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaFolder } from '@/components/media/FolderTree';
import { mediaFolderOptions } from '@/components/media/mediaFolderOptions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PopoverContent, PopoverTitle } from '@/components/ui/popover';

export function MediaMovePopover({
    folders,
    currentFolder,
    anchor,
    onMove,
}: {
    folders: MediaFolder[];
    currentFolder: number | null;
    anchor: React.RefObject<HTMLElement | null>;
    onMove: (folderId: number | null) => void;
}) {
    const { t: tLib } = useTranslation('library');

    const [query, setQuery] = useState('');
    const options = useMemo(() => mediaFolderOptions(folders, query), [folders, query]);
    const showUnfiled = 'unsortiert'.includes(query.trim().toLocaleLowerCase());

    return (
        <PopoverContent anchor={anchor} align="start" side="right" className="w-72 gap-2 p-2">
            <PopoverTitle className="px-2 pt-1">{tLib('moveTo')}</PopoverTitle>
            <div className="relative">
                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
                <Input
                    autoFocus
                    aria-label={tLib('searchFolders')}
                    placeholder={tLib('folderHint')}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="pl-8"
                />
            </div>
            <fieldset
                className="max-h-64 min-w-0 space-y-0.5 overflow-y-auto border-0"
                aria-label={tLib('destination')}
            >
                {showUnfiled && (
                    <Button
                        type="button"
                        variant="ghost"
                        className="h-9 w-full justify-start gap-2 font-normal"
                        disabled={currentFolder === null}
                        onClick={() => onMove(null)}
                    >
                        <Folder /> <span className="flex-1 truncate text-left">{tLib('unsorted')}</span>
                        {currentFolder === null && (
                            <span className="text-xs text-muted-foreground">
                                {tLib('current')} <Check className="inline size-3" />
                            </span>
                        )}
                    </Button>
                )}
                {options.map((folder) => (
                    <Button
                        key={folder.id}
                        type="button"
                        variant="ghost"
                        className="h-auto min-h-9 w-full justify-start gap-2 font-normal"
                        style={{ paddingLeft: `${Math.min(folder.depth, 6) * 14 + 8}px` }}
                        disabled={currentFolder === folder.id}
                        onClick={() => onMove(folder.id)}
                        title={folder.path}
                    >
                        <Folder />{' '}
                        <span className="min-w-0 flex-1 truncate text-left">
                            {query.trim() ? folder.path : folder.name}
                        </span>
                        {currentFolder === folder.id && (
                            <span className="text-xs text-muted-foreground">
                                {tLib('current')} <Check className="inline size-3" />
                            </span>
                        )}
                    </Button>
                ))}
                {!showUnfiled && options.length === 0 && (
                    <p className="px-2 py-3 text-sm text-muted-foreground">{tLib('noFolders')}</p>
                )}
            </fieldset>
        </PopoverContent>
    );
}
