import type { MediaFolder } from './FolderTree';

export type MediaFolderOption = { id: number; name: string; path: string; depth: number };

export function mediaFolderOptions(folders: MediaFolder[], query: string): MediaFolderOption[] {
    const children = new Map<number | null, MediaFolder[]>();
    const ids = new Set(folders.map((folder) => folder.id));
    for (const folder of folders) {
        const parent = folder.parent_id !== null && ids.has(folder.parent_id) ? folder.parent_id : null;
        children.set(parent, [...(children.get(parent) ?? []), folder]);
    }
    const options: MediaFolderOption[] = [];
    const seen = new Set<number>();
    function add(folder: MediaFolder, depth: number, prefix: string) {
        if (seen.has(folder.id)) return;
        seen.add(folder.id);
        const path = prefix ? `${prefix} / ${folder.name}` : folder.name;
        options.push({ id: folder.id, name: folder.name, path, depth });
        for (const child of children.get(folder.id) ?? []) add(child, depth + 1, path);
    }
    for (const folder of children.get(null) ?? []) add(folder, 0, '');
    for (const folder of folders) add(folder, 0, '');
    const normalized = query.trim().toLocaleLowerCase();
    return normalized ? options.filter((folder) => folder.path.toLocaleLowerCase().includes(normalized)) : options;
}
