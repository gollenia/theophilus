import { Link } from '@inertiajs/react';
import i18n from 'i18next';
import { Tags } from 'lucide-react';
import { createSlatePlugin, type TElement, type TRange } from 'platejs';
import {
    createPlatePlugin,
    type PlateEditor,
    PlateElement,
    type PlateElementProps,
    PlateLeaf,
    type PlateLeafProps,
    useEditorSelector,
} from 'platejs/react';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import {
    createContext,
    type KeyboardEvent,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { colorStyle } from '@/lib/color-palette';
import { TagBadge } from './TagBadge';
import { TagSelector } from './TagSelector';
import { type TagLink, type Target, tagError, useTags } from './tags';

function Label(props: PlateElementProps) {
    const tag = useTags()?.tags.find((t) => t.scope !== 'personal' && t.id === props.element.tagId);
    return (
        <PlateElement {...props} as="span">
            <span contentEditable={false} data-tag-label>
                {tag ? (
                    <Link href={`/tags/${tag.id}`}>
                        <TagBadge tag={tag} />
                    </Link>
                ) : (
                    String(props.element.label ?? '')
                )}
            </span>
            {props.children}
        </PlateElement>
    );
}
const labelConfig = { key: 'tag_label', node: { isElement: true, isInline: true, isVoid: true } };
export const TagLabelPlugin = createPlatePlugin(labelConfig).withComponent(Label);
export const StaticLabelPlugin = createSlatePlugin(labelConfig).withComponent((props: SlateElementProps) => (
    <SlateElement {...props} as="span">
        {String(props.element.label ?? '')}
        {props.children}
    </SlateElement>
));
function TaggedText(props: PlateLeafProps) {
    const store = useTags();
    const tag = store?.tags.find((t) => t.id === props.leaf.linkedTag);
    return (
        <PlateLeaf
            {...props}
            attributes={{ ...props.attributes, title: tag?.name }}
            className={tag ? `rounded-full ${colorStyle(tag.color).icon}` : undefined}
        >
            <span data-tag-text={String(props.leaf.linkedTagId)}>{props.children}</span>
        </PlateLeaf>
    );
}
export const LinkedTagPlugin = createPlatePlugin({ key: 'linkedTag', node: { isLeaf: true } }).withComponent(
    TaggedText,
);

type Mode = Target | { kind: 'label'; at: TRange; hash?: boolean };
export const TagActions = createContext<{ text: () => void; block: (id: string) => void }>({
    text: () => {},
    block: () => {},
});
export function BlockTags({ element, readOnly = false }: { element: TElement; readOnly?: boolean }) {
    const { t: tCommon } = useTranslation('common');

    const store = useTags();
    const actions = useContext(TagActions);
    const id = element.id;
    if (!store?.articleId || typeof id !== 'string') return null;
    const links = store.map[store.articleId]?.filter((l) => !l.orphan && l.block_id === id && l.kind === 'block') ?? [];
    if (!readOnly && !links.length) return null;
    return (
        <div contentEditable={false} className="flex flex-wrap gap-1">
            {readOnly && (
                <Button
                    variant="ghost"
                    type="button"
                    size="icon-xs"
                    className="absolute right-full top-0 mr-1 focus:opacity-100 group-hover/block:opacity-100 [@media(hover:hover)]:opacity-0"
                    title={tCommon('tags.privateBlock')}
                    onClick={() => actions.block(id)}
                >
                    <Tags className="size-4" />
                </Button>
            )}
            {links.map((l) => {
                const t = store.tags.find((t) => t.id === l.tag_id);
                return (
                    t && (
                        <Link key={l.id} href={`/tags/${t.id}`}>
                            <TagBadge tag={t} />
                        </Link>
                    )
                );
            })}
        </div>
    );
}

function selectionTarget(editor: PlateEditor): Target | null {
    const selection = editor.selection;
    if (!selection || selection.anchor.path[0] !== selection.focus.path[0]) return null;
    const index = selection.anchor.path[0];
    const block = editor.children[index];
    const start = editor.api.start([index]);
    if (!start || typeof block?.id !== 'string') return null;
    const excerpt = editor.api.string(selection);
    if (!excerpt.trim()) return null;
    const prefix = [selection.anchor, selection.focus]
        .map((focus) => editor.api.string({ anchor: start, focus }))
        .sort((a, b) => a.length - b.length)[0];
    const quote = excerpt.trim();
    return {
        kind: 'text',
        block_id: block.id,
        position: Array.from(prefix + excerpt.slice(0, excerpt.indexOf(quote))).length,
        excerpt: quote,
    };
}

export function SelectionTagButton({ reader = false }: { reader?: boolean }) {
    const { t: tCommon } = useTranslation('common');

    const actions = useContext(TagActions);
    const selected = useEditorSelector((e) => !!e.selection && e.api.isExpanded(), []);
    if (reader && !selected) return null;
    return (
        <Button
            variant="ghost"
            type="button"
            title={tCommon('tags.linkText')}
            aria-label={tCommon('tags.linkText')}
            size={reader ? 'sm' : 'icon-sm'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={actions.text}
        >
            <Tags className="size-4" />
            {reader && tCommon('tags.markPrivate')}
        </Button>
    );
}

export function useEditorTags(
    editor: PlateEditor,
    id: number,
    flush: () => Promise<boolean>,
    version: number,
    canEdit: boolean,
) {
    const store = useTags();
    const [mode, open] = useState<Mode | null>(null);
    const [orphanId, reattach] = useState(() => Number(new URLSearchParams(location.search).get('reattach')));
    const all = store?.map[id];
    const orphan = all?.find((l) => l.orphan && l.id === orphanId);
    const refresh = store?.load;
    const last = useRef(version);
    useEffect(() => {
        if (last.current !== version) {
            last.current = version;
            if (all?.some((l) => l.kind !== 'article')) refresh?.(id, true);
        }
    }, [version, all, refresh, id]);
    const byBlock = useMemo(() => {
        const grouped = new Map<string, TagLink[]>();
        for (const l of all ?? [])
            if (!l.orphan && l.kind === 'text' && l.block_id) {
                const list = grouped.get(l.block_id) ?? [];
                list.push(l);
                grouped.set(l.block_id, list);
            }
        return grouped;
    }, [all]);
    const decorate = useCallback(
        ({ entry: [node, path] }: { entry: [unknown, number[]] }) => {
            if (path.length !== 1 || !byBlock.size) return [];
            const block = node as TElement;
            const links = byBlock.get(String(block.id));
            if (!links) return [];
            const ranges: (TRange & { linkedTag: number; linkedTagId: number })[] = [];
            const content = editor.api.string(path);
            for (const l of links) {
                if (!l.excerpt) continue;
                const start = Array.from(content).slice(0, l.position).join('').length;
                if (!content.startsWith(l.excerpt, start)) continue;
                let offset = 0;
                for (const [leaf, p] of editor.api.nodes({ at: path, match: (n) => 'text' in n })) {
                    if (!('text' in leaf) || typeof leaf.text !== 'string') continue;
                    const a = Math.max(0, start - offset),
                        b = Math.min(leaf.text.length, start + l.excerpt.length - offset);
                    if (a < b)
                        ranges.push({
                            anchor: { path: p, offset: a },
                            focus: { path: p, offset: b },
                            linkedTag: l.tag_id,
                            linkedTagId: l.id,
                        });
                    offset += leaf.text.length;
                }
            }
            return ranges;
        },
        [byBlock, editor],
    );
    const label = () => {
        if (canEdit && editor.selection && store?.canWrite) open({ kind: 'label', at: editor.selection });
    };
    function onKeyDown(e: KeyboardEvent) {
        if (
            e.key !== '#' ||
            e.ctrlKey ||
            e.metaKey ||
            e.nativeEvent.isComposing ||
            !canEdit ||
            !store?.canWrite ||
            !editor.selection ||
            editor.api.isExpanded() ||
            editor.api.some({ match: { type: 'code_block' } })
        )
            return;
        const start = editor.api.start([editor.selection.anchor.path[0]]);
        if (!start) return;
        const before = editor.api.string({ anchor: start, focus: editor.selection.anchor });
        if (before && !/\s$/u.test(before)) return;
        e.preventDefault();
        open({ kind: 'label', at: editor.selection, hash: true });
    }
    function literal(suffix: string) {
        if (mode?.kind !== 'label') return;
        editor.tf.select(mode.at);
        editor.tf.insertText('#');
        if (suffix) editor.tf.insertText(suffix);
        open(null);
        requestAnimationFrame(() => editor.tf.focus());
    }
    const actions = {
        block: (block_id: string) => open({ kind: 'block', block_id }),
        text: async () => {
            const target = selectionTarget(editor);
            if (!target) return toast.info(i18n.t('common:tags.selectText'));
            if (orphan && store) {
                try {
                    if (!(await flush())) return;
                    const tag = store.tags.find((t) => t.id === orphan.tag_id);
                    if (tag) {
                        await store.toggle(id, target, tag, undefined, orphan.id);
                        reattach(0);
                        history.replaceState(history.state, '', location.pathname);
                        toast.success(i18n.t('common:tags.reattached'));
                    }
                } catch (e) {
                    tagError(e);
                }
            } else open(target);
        },
    };
    const assigned =
        all?.filter(
            (l) =>
                mode &&
                mode.kind !== 'label' &&
                !l.orphan &&
                l.kind === mode.kind &&
                l.block_id === mode.block_id &&
                (mode.kind !== 'text' || (l.position === mode.position && l.excerpt === mode.excerpt)),
        ) ?? [];
    const selector = mode && store && (
        <TagSelector
            literal={mode.kind === 'label' && mode.hash ? literal : undefined}
            personalOnly={!canEdit}
            sharedOnly={mode.kind === 'label'}
            selected={assigned.map((l) => l.tag_id)}
            close={() => open(null)}
            toggle={async (tag) => {
                if (mode.kind === 'label') {
                    editor.tf.select(mode.at);
                    editor.tf.insertNodes({
                        type: 'tag_label',
                        tagId: tag.id,
                        label: tag.name,
                        children: [{ text: '' }],
                    });
                    open(null);
                    requestAnimationFrame(() => editor.tf.focus());
                } else {
                    if (!(await flush())) throw new Error(i18n.t('editor:documentPending'));
                    await store.toggle(
                        id,
                        mode,
                        tag,
                        assigned.find((l) => l.tag_id === tag.id),
                    );
                }
            }}
        />
    );
    return {
        linksReady: !!all,
        onKeyDown,
        decorate,
        actions,
        selector,
        orphan,
        label,
        canWrite: canEdit && store?.canWrite,
    };
}
