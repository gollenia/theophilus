import i18n from 'i18next';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { request } from '@/lib/json-request';
export type Tag = {
    id: number;
    name: string;
    color: string;
    icon?: string;
    scope?: 'personal' | 'global' | 'workspace';
    workspace_id?: number | null;
};
export type Scope = WorkspaceSummary;
export type Target = { kind: 'article' | 'block' | 'text'; block_id?: string; position?: number; excerpt?: string };
export type TagLink = Target & { id: number; article_id: number; tag_id: number; orphan: boolean };
export type Catalog = { tags: Tag[]; workspaces: Scope[]; admin: boolean };
export function scopeName(tag: Tag, spaces: Scope[]) {
    return tag.scope === 'global'
        ? i18n.t('common:workspace.global')
        : tag.workspace_id
          ? (spaces.find((w) => w.id === tag.workspace_id)?.name ?? 'Workspace')
          : i18n.t('common:workspace.personal');
}
export function tagError(error: unknown) {
    toast.error(error instanceof Error ? error.message : i18n.t('common:tags.failed'));
}
export function api<T>(url: string, method = 'get', data?: unknown) {
    return request<T>({ url, method }, data);
}
const empty: Catalog = { tags: [], workspaces: [], admin: false };
function useStore(active: boolean, workspaceId?: number, articleId?: number) {
    const [catalog, set] = useState<Catalog>(empty);
    const [map, setMap] = useState<Record<number, TagLink[]>>({});
    const pending = useRef(new Set<number>());
    const loaded = useRef(new Set<number>());
    const reload = useCallback(async () => set(await api<Catalog>('/tags/catalog')), []);
    useEffect(() => {
        if (active) void reload().catch(tagError);
    }, [active, reload]);
    const load = useCallback(
        (id: number, force = false) => {
            if (loaded.current.has(id) && !force) return;
            loaded.current.add(id);
            pending.current.add(id);
            if (pending.current.size > 1) return;
            queueMicrotask(() => {
                const ids = [...pending.current];
                pending.current.clear();
                while (ids.length) {
                    const articles = ids.splice(0, 500);
                    api<TagLink[]>('/tag-links/query', 'post', { articles, document: !!articleId })
                        .then((rows) => {
                            const grouped: Record<number, TagLink[]> = {};
                            for (const key of articles) grouped[key] = [];
                            for (const row of rows) grouped[row.article_id].push(row);
                            setMap((old) => ({ ...old, ...grouped }));
                        })
                        .catch((e) => {
                            for (const key of articles) loaded.current.delete(key);
                            tagError(e);
                        });
                }
            });
        },
        [articleId],
    );
    useEffect(() => {
        if (articleId) load(articleId);
    }, [articleId, load]);
    const space = catalog.workspaces.find((w) => w.id === workspaceId);
    const canWrite = space?.role === 'owner' || space?.role === 'editor';
    const tags = useMemo(
        () => catalog.tags.filter((t) => !t.workspace_id || t.workspace_id === workspaceId),
        [catalog.tags, workspaceId],
    );
    async function toggle(id: number, target: Target, tag: Tag, existing?: TagLink, reattach?: number) {
        if (existing) {
            await api(`/tag-links/${id}/${existing.id}`, 'delete');
            setMap((old) => ({ ...old, [id]: old[id].filter((l) => l.id !== existing.id) }));
        } else {
            const saved = await api<TagLink>(`/tag-links/${id}`, 'post', { ...target, tag_id: tag.id, reattach });
            setMap((old) => ({
                ...old,
                [id]: [...(old[id] ?? []).filter((l) => l.id !== reattach && l.id !== saved.id), saved],
            }));
        }
    }
    return { catalog, tags, canWrite, workspaceId, articleId, map, load, toggle, reload };
}
const Context = createContext<ReturnType<typeof useStore> | null>(null);
export function TagProvider({
    children,
    active,
    workspaceId,
    articleId,
}: {
    children: ReactNode;
    active: boolean;
    workspaceId?: number;
    articleId?: number;
}) {
    const parent = useTags();
    const inherited = parent && parent.workspaceId === workspaceId && parent.articleId === articleId ? parent : null;
    const value = useStore(active && !inherited, workspaceId, inherited ? undefined : articleId);
    return <Context.Provider value={inherited ?? value}>{children}</Context.Provider>;
}
export function useTags() {
    return useContext(Context);
}
