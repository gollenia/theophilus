import { DndPlugin, useDraggable, useDropLine } from '@platejs/dnd';
import i18n from 'i18next';
import {
    ArrowDown,
    ArrowUp,
    Bookmark,
    Clipboard,
    Copy,
    FolderKanban,
    GripVertical,
    Link2,
    MessageSquare,
    Plus,
    Scissors,
    Sparkles,
    Tags,
    Trash2,
} from 'lucide-react';
import { KEYS, type TElement } from 'platejs';
import {
    createPlatePlugin,
    MemoizedChildren,
    type PlateEditor,
    type PlateElementProps,
    type RenderNodeWrapper,
} from 'platejs/react';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useTranslation } from 'react-i18next';
import { AnnotationDraft } from '@/components/editor/annotation-draft';
import { type Annotation, annotationColor, InlineAnnotation } from '@/components/editor/annotations';
import { BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';
import { blockScope, columnBlocks, performBlockAction, removeBlocks } from '@/components/editor/blockActions';
import { isProjectListItem } from '@/components/editor/list-project';
import { BlockShortcutKit } from '@/components/editor/plugins/block-shortcut-kit';
import { plainParagraphText } from '@/components/editor/text-smoothing';
import { ToggleFrameBorders, toggleFrameClass, useToggleFrames } from '@/components/editor/toggle-frame';
import { adjacentBlockGroup, blockGroupEnd, toggleContentIndent } from '@/components/editor/toggle-structure';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { BlockTags, TagActions } from '@/components/tags/EditorTags';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useShortcutModifier } from '@/components/workspace/useShortcutModifier';

export type CommentSummary = { total: number; open: number };
export const BlockCommentContext = createContext<{
    addAnnotation: (blockId: string) => void;
    draftBlockId: string | null;
    draftBody: string;
    hasDraftText: () => boolean;
    setDraftBody: (body: string) => void;
    showInline: boolean;
    cancelDraft: () => void;
    createAnnotation: (blockId: string, body: string) => Promise<void>;
    annotations: Annotation[];
    fullWidth: boolean;
    canEdit: boolean;
    saveAnnotation: (id: number, body: string, color: string) => Promise<void>;
    deleteAnnotation: (id: number) => Promise<void>;
    copyBlockLink: (blockId: string) => Promise<void>;
    convertList?: (element: TElement) => void;
    smoothBlock: (element: TElement) => void;
    selectMarkerBlock: (element: TElement) => void;
}>({
    addAnnotation: () => {},
    draftBlockId: null,
    draftBody: '',
    hasDraftText: () => false,
    setDraftBody: () => {},
    showInline: false,
    cancelDraft: () => {},
    createAnnotation: async () => {},
    annotations: [],
    fullWidth: false,
    canEdit: false,
    saveAnnotation: async () => {},
    deleteAnnotation: async () => {},
    copyBlockLink: async () => {},
    smoothBlock: () => {},
    selectMarkerBlock: () => {},
});

function useToolbarTop(editor: PlateEditor, element: TElement) {
    const [top, setTop] = useState(0);
    const align = useCallback(() => {
        const node = editor.api.toDOMNode(element);
        if (!node) return;
        const styles = window.getComputedStyle(node);
        const marginTop = Number.parseFloat(styles.marginTop) || 0;
        const paddingTop = Number.parseFloat(styles.paddingTop) || 0;
        const lineHeight = Number.parseFloat(styles.lineHeight) || 28;
        setTop(marginTop + paddingTop + Math.max(0, (lineHeight - 28) / 2));
    }, [editor, element]);
    useLayoutEffect(() => {
        align();
    }, [align]);
    return { top, align };
}

function CommentMarker({ element, top }: { element: TElement; top: number }) {
    const { t: tEditor } = useTranslation('editor');

    const {
        annotations,
        showInline,
        canEdit,
        saveAnnotation,
        deleteAnnotation,
        draftBlockId,
        draftBody,
        hasDraftText,
        setDraftBody,
        cancelDraft,
        createAnnotation,
    } = useContext(BlockCommentContext);
    const [open, setOpen] = useState(false);
    const id = typeof element.id === 'string' ? element.id : '';
    const items = annotations.filter((item) => item.block_id === id);
    const hasDraft = canEdit && draftBlockId === id;
    const hasMarker = !!readBlockMarker(element);
    useEffect(() => {
        if (hasDraft && !showInline) setOpen(true);
    }, [hasDraft, showInline]);
    if (!items.length && !hasDraft) return null;
    const notes = (
        <>
            {items.map((item) => (
                <InlineAnnotation
                    key={item.id}
                    item={item}
                    canEdit={canEdit}
                    onSave={saveAnnotation}
                    onDelete={deleteAnnotation}
                />
            ))}
            {hasDraft && (
                <AnnotationDraft
                    body={draftBody}
                    onChange={setDraftBody}
                    onCancel={cancelDraft}
                    onSave={(body) => createAnnotation(id, body)}
                />
            )}
        </>
    );
    if (showInline)
        return (
            <div contentEditable={false} className="relative z-10">
                <div
                    className="float-right -mr-52 w-48 space-y-1"
                    style={hasMarker ? { paddingTop: top + 32 } : undefined}
                >
                    {notes}
                </div>
            </div>
        );
    return (
        <div contentEditable={false} className="relative z-10">
            <Popover
                open={open}
                onOpenChange={(next) => {
                    if (!next && hasDraft && hasDraftText()) return;
                    setOpen(next);
                }}
            >
                <PopoverTrigger
                    render={
                        <button
                            type="button"
                            aria-label={tEditor('notesCount', { count: items.length })}
                            title={tEditor('showMarginNotes')}
                            style={{ top }}
                            className={`absolute right-full flex size-6 -translate-x-12 items-center justify-center border-l-2 bg-white text-stone-800 hover:opacity-80 ${annotationColor(items[0]?.annotation_color ?? 'yellow').border}`}
                        />
                    }
                >
                    <MessageSquare className="size-4" />
                </PopoverTrigger>
                <PopoverContent side="right" align="start" className="w-64 p-1">
                    {notes}
                </PopoverContent>
            </Popover>
        </div>
    );
}

const BlockDraggable: RenderNodeWrapper = ({ editor, path, element }) => {
    if (path.length !== 1) {
        if (!editor.dom.readOnly && path.length >= 3 && columnBlocks(editor, path.slice(0, -1)))
            return (props) => <BlockControls {...props} />;
        const marker = readBlockMarker(element);
        if (!marker) return;
        return ({ children }) => (
            <div className="relative flow-root">
                <div contentEditable={false} className="absolute top-0 left-full ml-1">
                    <BlockMarkerIcon marker={marker} />
                </div>
                <MemoizedChildren>{children}</MemoizedChildren>
            </div>
        );
    }
    if (editor.dom.readOnly) return (props) => <ReadOnlyBlock {...props} />;

    return (props) => <DraggableBlock {...props} />;
};

function ReadOnlyBlock({ children, editor, element }: PlateElementProps) {
    const frames = useToggleFrames(editor, element);
    const { top } = useToolbarTop(editor, element);
    const marker = readBlockMarker(element);
    return (
        <div
            data-editor-block
            data-tag-block={String(element.id)}
            className={`group/block relative flow-root ${toggleFrameClass(frames)}`}
        >
            <ToggleFrameBorders frames={frames} />
            <CommentMarker element={element} top={top} />
            {marker && (
                <div contentEditable={false} style={{ top }} className="absolute left-full ml-1">
                    <BlockMarkerIcon marker={marker} />
                </div>
            )}
            <MemoizedChildren>{children}</MemoizedChildren>
            <BlockTags element={element} readOnly />
        </div>
    );
}

function DraggableBlock(props: PlateElementProps) {
    const drag = useDraggable({ element: props.element });
    const { dropLine } = useDropLine();
    return <BlockControls {...props} drag={drag} dropLine={dropLine} />;
}

function BlockControls({
    children,
    editor,
    element,
    drag,
    dropLine,
}: PlateElementProps & {
    drag?: ReturnType<typeof useDraggable>;
    dropLine?: ReturnType<typeof useDropLine>['dropLine'];
}) {
    const nested = !drag;
    const { t: tEditor } = useTranslation('editor');

    const tagActions = useContext(TagActions);
    const modifier = useShortcutModifier();
    const rootFrames = useToggleFrames(editor, element);
    const frames = nested ? [] : rootFrames;
    const { addAnnotation, copyBlockLink, smoothBlock, selectMarkerBlock, convertList } =
        useContext(BlockCommentContext);
    const { nodeRef, handleRef, isDragging } = drag ?? {};
    const { top: toolbarTop, align: alignToolbar } = useToolbarTop(editor, element);
    const [menuOpen, setMenuOpen] = useState(false);
    const [clipboardError, setClipboardError] = useState('');
    const [markerOpen, setMarkerOpen] = useState(false);
    const marker = readBlockMarker(element);

    function currentPath() {
        return (
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined)
        );
    }

    function runBlockAction(action: Parameters<typeof performBlockAction>[2]) {
        const path = currentPath();
        if (path) performBlockAction(editor, path, action);
    }

    async function copyBlock(cut = false) {
        const path = currentPath();
        if (!path) return;
        setClipboardError('');
        try {
            const scope = blockScope(editor, path);
            if (!scope) return;
            const { blocks, index, parent } = scope;
            const end = blockGroupEnd(blocks, index);
            if (end === index + 1) editor.tf.select(path);
            else {
                const anchor = editor.api.start(path);
                const focus = editor.api.end([...parent, end - 1]);
                if (!anchor || !focus) throw new Error(tEditor('couldNotSelectTheBlock'));
                editor.tf.select({ anchor, focus });
            }
            editor.tf.focus();
            const data = new DataTransfer();
            editor.tf.setFragmentData(data);
            const html = data.getData('text/html');
            const text = data.getData('text/plain');
            if (!html || !navigator.clipboard?.write) throw new Error();
            await navigator.clipboard.write([
                new ClipboardItem({
                    'text/html': new Blob([html], { type: 'text/html' }),
                    'text/plain': new Blob([text], { type: 'text/plain' }),
                }),
            ]);
            if (cut) {
                const nextPath = currentPath();
                if (nextPath) {
                    const next = blockScope(editor, nextPath);
                    if (next) removeBlocks(editor, nextPath, blockGroupEnd(next.blocks, next.index) - next.index);
                }
            }
        } catch {
            setClipboardError(tEditor('couldNotCopyAllowClipboardAccess'));
        }
    }

    function cannotMove(direction: -1 | 1) {
        const path = currentPath();
        const scope = path && blockScope(editor, path);
        if (!scope) return true;
        const { blocks, index } = scope;
        const neighbor = index + direction;
        if (!blocks[neighbor]) return true;
        if (
            [index, neighbor].some(
                (i) => blocks[i].type === KEYS.toggle || toggleContentIndent(blocks, i) !== undefined,
            )
        )
            return adjacentBlockGroup(blocks, index, direction) === null;
        return false;
    }

    const convertible = [KEYS.p, ...KEYS.heading, KEYS.blockquote].includes(String(element.type));
    function convertBlock(type: string) {
        const foundPath = currentPath();
        if (!foundPath) return;
        const path = foundPath;
        const scope = blockScope(editor, path);
        if (!scope) return;
        editor.tf.withoutNormalizing(() => {
            if (element.type === KEYS.blockquote) {
                if (type === KEYS.blockquote) return;
                editor.tf.unwrapNodes({ at: path, match: { type: KEYS.blockquote } });
            }
            const insideToggle = toggleContentIndent(scope.blocks, scope.index) !== undefined;
            if (type === KEYS.blockquote) {
                editor.tf.unsetNodes(insideToggle ? ['listStyleType'] : ['indent', 'listStyleType'], { at: path });
                editor.tf.setNodes({ type: KEYS.p }, { at: path });
                const indent = insideToggle ? Number(element.indent ?? 0) : 0;
                editor.tf.wrapNodes(
                    { type: KEYS.blockquote, ...(indent ? { indent } : {}), children: [] },
                    { at: path },
                );
            } else if (type === KEYS.ul || type === KEYS.ol || type === KEYS.listTodo) {
                const indent = insideToggle ? Number(element.indent ?? 0) + (element.listStyleType ? 0 : 1) : 1;
                editor.tf.setNodes({ type: KEYS.p, indent: Math.max(1, indent), listStyleType: type }, { at: path });
            } else {
                if (!insideToggle) {
                    editor.tf.unsetNodes('indent', { at: path });
                } else if (element.listStyleType && Number(element.indent ?? 0) > 1) {
                    editor.tf.setNodes({ indent: Number(element.indent) - 1 }, { at: path });
                } else if (element.listStyleType) {
                    editor.tf.unsetNodes('indent', { at: path });
                }
                editor.tf.unsetNodes('listStyleType', { at: path });
                editor.tf.setNodes({ type }, { at: path });
            }
        });
        editor.tf.focus();
    }

    return (
        // biome-ignore lint/a11y/noStaticElementInteractions: The wrapper handles pointer alignment and context-menu events; controls remain independently keyboard accessible.
        <div
            data-editor-block
            data-tag-block={String(element.id)}
            className={`${nested ? 'group/column-block pl-6' : 'group/block'} relative flow-root ${isDragging ? 'opacity-50' : ''} ${toggleFrameClass(frames)}`}
            onMouseEnter={alignToolbar}
            onFocus={alignToolbar}
            onContextMenu={(event) => {
                if (event.defaultPrevented) return;
                const selection = window.getSelection();
                if (
                    (event.target as HTMLElement).closest('td, th, input, textarea, a') ||
                    (selection && !selection.isCollapsed)
                )
                    return;
                event.preventDefault();
                event.stopPropagation();
                alignToolbar();
                setMenuOpen(true);
            }}
        >
            <ToggleFrameBorders frames={frames} />
            <CommentMarker element={element} top={toolbarTop} />
            {marker && (
                <div contentEditable={false} style={{ top: toolbarTop }} className="absolute left-full ml-1">
                    <BlockMarkerIcon marker={marker} />
                </div>
            )}
            {markerOpen && (
                <IconSelectorDialog
                    open={markerOpen}
                    onOpenChange={setMarkerOpen}
                    title={tEditor('blockMarker')}
                    description={tEditor('chooseAnEmojiOrALucide')}
                    enableColor
                    initialColor={marker?.color ?? null}
                    onSelectIcon={(type, icon, color) => {
                        const path = currentPath();
                        const selectedColor = type === 'lucide' ? color : marker?.color;
                        if (path) {
                            editor.tf.setNodes(
                                { blockMarker: { type, icon, ...(selectedColor ? { color: selectedColor } : {}) } },
                                { at: path },
                            );
                            const updated = editor.api.node<TElement>(path);
                            if (updated) selectMarkerBlock(updated[0]);
                        }
                        setMarkerOpen(false);
                    }}
                />
            )}
            <div
                contentEditable={false}
                style={{ top: toolbarTop }}
                className={`absolute flex h-7 items-center opacity-0 focus-within:opacity-100 ${nested ? 'left-0 z-10 group-hover/column-block:opacity-100 [@media(hover:none)]:opacity-100' : 'right-full group-hover/block:opacity-100'}`}
            >
                {!nested && (
                    <button
                        type="button"
                        aria-label={tEditor('addBlock')}
                        className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => runBlockAction('insert-below')}
                    >
                        <Plus className="size-4" />
                    </button>
                )}
                <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                    <DropdownMenuTrigger
                        render={
                            <button
                                ref={handleRef}
                                type="button"
                                aria-label={tEditor(nested ? 'openBlockMenu' : 'openBlockMenuOrDragBlock')}
                                className={`flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted ${nested ? '' : 'cursor-grab active:cursor-grabbing'}`}
                            >
                                <GripVertical className="size-4" />
                            </button>
                        }
                    />
                    <DropdownMenuContent
                        align="start"
                        side="bottom"
                        className="w-max min-w-72 max-w-[calc(100vw-1rem)] overflow-x-auto whitespace-nowrap [&_[data-slot=dropdown-menu-shortcut]]:ml-6 [&_[data-slot=dropdown-menu-shortcut]]:tracking-normal [&_[data-slot=dropdown-menu-shortcut]]:text-muted-foreground/65"
                    >
                        {convertible && (
                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>{tEditor('turnInto')}</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                    {[
                                        { label: tEditor('text'), type: KEYS.p },
                                        ...KEYS.heading.map((type, index) => ({
                                            label: tEditor('heading', { level: index + 1 }),
                                            type,
                                        })),
                                        { label: tEditor('bulletList'), type: KEYS.ul },
                                        { label: tEditor('numberedList'), type: KEYS.ol },
                                        { label: tEditor('checklist'), type: KEYS.listTodo },
                                        { label: tEditor('quote'), type: KEYS.blockquote },
                                    ].map(({ label, type }) => (
                                        <DropdownMenuItem key={type} onClick={() => convertBlock(type)}>
                                            {label}
                                        </DropdownMenuItem>
                                    ))}
                                    {!nested && convertList && isProjectListItem(element) && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem onClick={() => convertList(element)}>
                                                <FolderKanban />
                                                {tEditor('project')}
                                            </DropdownMenuItem>
                                        </>
                                    )}
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>
                        )}
                        {!nested && plainParagraphText(element) !== null && (
                            <DropdownMenuItem onClick={() => smoothBlock(element)}>
                                <Sparkles /> {tEditor('polishText')}
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                            disabled={typeof element.id !== 'string'}
                            onClick={() => {
                                if (typeof element.id === 'string') {
                                    selectMarkerBlock(element);
                                    addAnnotation(element.id);
                                }
                            }}
                        >
                            <MessageSquare /> {tEditor('addMarginNote')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() => {
                                const path = currentPath();
                                if (path) editor.tf.select(path);
                                window.setTimeout(() => setMarkerOpen(true), 0);
                            }}
                        >
                            <Bookmark /> {marker ? tEditor('changeBlockMarker') : tEditor('addBlockMarker')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            disabled={typeof element.id !== 'string'}
                            onClick={() => {
                                if (typeof element.id !== 'string') return;
                                setClipboardError('');
                                void copyBlockLink(element.id).catch((error: unknown) => {
                                    setClipboardError(
                                        error instanceof Error ? error.message : i18n.t('editor:blockLinkFailed'),
                                    );
                                });
                            }}
                        >
                            <Link2 /> {tEditor('copyBlockLink')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            disabled={typeof element.id !== 'string'}
                            onClick={() => {
                                if (typeof element.id === 'string') tagActions.block(element.id);
                            }}
                        >
                            <Tags />
                            {tEditor('blockTags')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => runBlockAction('duplicate')}>
                            <Copy /> {tEditor('duplicate')}
                            <DropdownMenuShortcut>{modifier}+Alt+⇧+D</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => runBlockAction('insert-above')}>
                            <Plus /> {tEditor('insertBlockAbove')}
                            <DropdownMenuShortcut>{modifier}+Alt+⇧+↑</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => runBlockAction('insert-below')}>
                            <Plus /> {tEditor('insertBlockBelow')}
                            <DropdownMenuShortcut>{modifier}+Alt+⇧+↓</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void copyBlock()}>
                            <Clipboard /> {tEditor('copy')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void copyBlock(true)}>
                            <Scissors /> {tEditor('cut')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={cannotMove(-1)} onClick={() => runBlockAction('move-up')}>
                            <ArrowUp /> {tEditor('moveUp')}
                            <DropdownMenuShortcut>{modifier}+Alt+↑</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={cannotMove(1)} onClick={() => runBlockAction('move-down')}>
                            <ArrowDown /> {tEditor('moveDown')}
                            <DropdownMenuShortcut>{modifier}+Alt+↓</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => runBlockAction('delete')}>
                            <Trash2 /> {tEditor('deleteBlock')}
                            <DropdownMenuShortcut>{modifier}+Alt+⌫</DropdownMenuShortcut>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            {clipboardError && (
                <p role="alert" contentEditable={false} className="text-xs text-destructive">
                    {clipboardError}
                </p>
            )}
            <div ref={nodeRef} className="relative flow-root">
                <MemoizedChildren>{children}</MemoizedChildren>
                <BlockTags element={element} />
                {dropLine && (
                    <div
                        className={`pointer-events-none absolute inset-x-0 h-0.5 bg-ring ${dropLine === 'top' ? 'top-0' : 'bottom-0'}`}
                    />
                )}
            </div>
        </div>
    );
}

export const DndKit = [
    BlockShortcutKit,
    // Keep block controls available to readers without enabling drag handlers.
    createPlatePlugin({ key: 'blockFrame', render: { aboveNodes: BlockDraggable } }),
    DndPlugin.configure({
        options: { enableScroller: true },
        render: {
            aboveSlate: ({ children }) => <DndProvider backend={HTML5Backend}>{children}</DndProvider>,
        },
    }),
];
