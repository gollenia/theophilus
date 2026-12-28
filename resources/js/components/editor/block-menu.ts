import { insertCallout } from '@platejs/callout';
import { insertCodeBlock } from '@platejs/code-block';
import { insertExcalidraw } from '@platejs/excalidraw';
import { insertFootnote } from '@platejs/footnote';
import { toggleColumnGroup } from '@platejs/layout';
import { insertEquation } from '@platejs/math';
import { TablePlugin } from '@platejs/table/react';
import { insertToc } from '@platejs/toc';
import type { TFunction } from 'i18next';
import {
    Blocks,
    BookOpen,
    ChartNoAxesColumn,
    ChevronRight,
    Code2,
    Columns2,
    Columns3,
    FileDown,
    FileText,
    FolderKanban,
    Footprints,
    GitFork,
    Heading1,
    Heading2,
    Heading3,
    Heading4,
    Heading5,
    Headphones,
    Image,
    Keyboard,
    LayoutGrid,
    Lightbulb,
    Link,
    List,
    ListChecks,
    ListFilter,
    ListOrdered,
    ListTree,
    type LucideIcon,
    Minus,
    Music,
    PencilRuler,
    Pilcrow,
    Quote,
    Radical,
    Subscript,
    Superscript,
    Table,
    Tag,
    Video,
} from 'lucide-react';
import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import type { ContextType } from 'react';
import { insertSlashBlock } from '@/components/editor/insert-slash-block';
import { MERMAID_EXAMPLE } from '@/components/editor/plugins/mermaid-kit';
import type { SlashActions } from '@/components/editor/slash-actions-context';
import { applyBlock } from './apply-menu-block';

export type BlockCommand = {
    value: string;
    label: string;
    icon: LucideIcon;
    keywords?: string[];
    hint?: string;
    run: () => void;
};

const blocks = [
    { label: 'text', type: KEYS.p, icon: Pilcrow },
    { label: 'heading1', type: KEYS.h1, icon: Heading1 },
    { label: 'heading2', type: KEYS.h2, icon: Heading2 },
    { label: 'heading3', type: KEYS.h3, icon: Heading3 },
    { label: 'heading4', type: KEYS.h4, icon: Heading4 },
    { label: 'heading5', type: KEYS.h5, icon: Heading5 },
    { label: 'blockQuote', type: KEYS.blockquote, icon: Quote },
    { label: 'bulletList', type: KEYS.ul, icon: List },
    { label: 'numberedList', type: KEYS.ol, icon: ListOrdered },
    { label: 'checklist', type: KEYS.listTodo, icon: ListChecks },
    { label: 'toggle', type: KEYS.toggle, icon: ChevronRight },
] as const;

const markdownHints: Record<string, string> = {
    [KEYS.h1]: '#',
    [KEYS.h2]: '##',
    [KEYS.h3]: '###',
    [KEYS.h4]: '####',
    [KEYS.h5]: '#####',
    [KEYS.blockquote]: '>',
    [KEYS.ul]: '-',
    [KEYS.ol]: '1.',
    [KEYS.listTodo]: '[]',
};

const marks = [
    {
        label: 'superscript',
        mark: 'superscript',
        icon: Superscript,
        keywords: ['superscript'],
    },
    { label: 'subscript', mark: 'subscript', icon: Subscript, keywords: ['subscript'] },
    { label: 'inlineCode', mark: 'code', icon: Code2, keywords: ['inline code'] },
    { label: 'keyboard', mark: 'kbd', icon: Keyboard, keywords: ['keyboard', 'taste', 'kbd'] },
] as const;

export function blockMenu(
    editor: PlateEditor,
    actions: ContextType<typeof SlashActions>,
    t: TFunction<'editor'>,
): { label: string; items: BlockCommand[] }[] {
    const insert =
        (type: string, props: Record<string, string> = {}) =>
        () =>
            insertSlashBlock(editor, () =>
                editor.tf.insertNodes({ type, ...props, children: [{ text: '' }] }, { select: true }),
            );
    type Label = keyof Omit<typeof import('../../locales/de/editor.json'), 'palette' | 'outlineSettings'>;
    type Item = Omit<BlockCommand, 'label'> & { label: Label };
    const definitions: { label: Label; items: Item[] }[] = [
        {
            label: 'textAndLayout',
            items: [
                ...blocks.map(({ label, type, icon }) => ({
                    label,
                    icon,
                    value: type,
                    hint: markdownHints[type],
                    keywords: type === KEYS.blockquote ? ['Zitat', 'Quote', 'Blockquote'] : undefined,
                    run: () => applyBlock(editor, type),
                })),
                ...(actions.openTag
                    ? [
                          {
                              label: 'tag' as const,
                              value: 'tag-label',
                              icon: Tag,
                              keywords: ['label', 'etikett'],
                              run: actions.openTag,
                          },
                      ]
                    : []),
                ...marks.map(({ label, mark, icon, keywords }) => ({
                    label,
                    icon,
                    keywords: [...keywords],
                    value: `inline-${mark}`,
                    run: () => {
                        if (mark === 'superscript') editor.tf.removeMark('subscript');
                        if (mark === 'subscript') editor.tf.removeMark('superscript');
                        editor.tf.addMarks({ [mark]: true });
                    },
                })),
                {
                    value: 'horizontal-rule',
                    label: 'divider',
                    icon: Minus,
                    hint: '---',
                    keywords: ['linie', 'trennstrich', 'divider', 'horizontal'],
                    run: insert(KEYS.hr),
                },
                {
                    value: 'code-block',
                    label: 'code',
                    icon: Code2,
                    run: () => insertSlashBlock(editor, () => insertCodeBlock(editor)),
                },
                {
                    value: 'columns-2',
                    label: '2Columns',
                    icon: Columns2,
                    keywords: ['spalten', 'columns'],
                    run: () => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 2 })),
                },
                {
                    value: 'columns-3',
                    label: '3Columns',
                    icon: Columns3,
                    keywords: ['spalten', 'columns'],
                    run: () => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 3 })),
                },
                {
                    value: 'toc',
                    label: 'tableOfContents',
                    icon: ListTree,
                    keywords: ['inhalt', 'übersicht', 'toc'],
                    run: () => insertSlashBlock(editor, () => insertToc(editor, { select: true })),
                },
                {
                    value: 'equation',
                    label: 'equation',
                    icon: Radical,
                    keywords: ['latex', 'mathematik', 'gleichung'],
                    run: () => insertSlashBlock(editor, () => insertEquation(editor, { select: true })),
                },
                {
                    value: 'callout',
                    label: 'callout',
                    icon: Lightbulb,
                    keywords: ['hinweis', 'info'],
                    run: () => insertSlashBlock(editor, () => insertCallout(editor, { icon: '💡', select: true })),
                },
                {
                    value: 'table',
                    label: 'table',
                    icon: Table,
                    run: () =>
                        insertSlashBlock(editor, () =>
                            editor.getTransforms(TablePlugin).insert.table({}, { select: true }),
                        ),
                },
            ],
        },
        {
            label: 'linksAndReferences',
            items: [
                {
                    value: 'footnote',
                    label: 'footnote',
                    icon: Footprints,
                    keywords: ['fussnote', 'footnote'],
                    run: () => insertFootnote(editor),
                },
                { value: 'link', label: 'link', icon: Link, run: actions.openLink },
                {
                    value: 'block-reference',
                    label: 'blockreferenz',
                    icon: Blocks,
                    keywords: ['block', 'referenz', 'einbinden'],
                    run: insert('block_embed', { url: '' }),
                },
                {
                    value: 'child-pages',
                    label: 'subpageCards',
                    icon: LayoutGrid,
                    keywords: ['unterseiten', 'karten', 'übersicht'],
                    run: insert('child_pages'),
                },
                { value: 'verweis', label: 'reference', icon: FileText, run: () => actions.openReference() },
                {
                    value: 'bibelstelle',
                    label: 'biblePassage',
                    icon: BookOpen,
                    keywords: ['bibel', 'bible', 'vers'],
                    run: actions.openBible,
                },
            ],
        },
        {
            label: 'embeds',
            items: [
                { value: 'image', label: 'image', icon: Image, run: actions.openImage },
                {
                    value: 'datei',
                    label: 'file',
                    icon: FileDown,
                    keywords: ['download', 'file', 'anhang', 'pdf'],
                    run: actions.openFile,
                },
                {
                    value: 'audio',
                    label: 'audio',
                    icon: Headphones,
                    keywords: ['aufnahme', 'mikrofon', 'mp3'],
                    run: actions.openAudio,
                },
                {
                    value: 'youtube',
                    label: 'youtubeVideo',
                    icon: Video,
                    keywords: ['video', 'einbetten'],
                    run: insert(KEYS.mediaEmbed, { url: '' }),
                },
                {
                    value: 'music',
                    label: 'music',
                    icon: Music,
                    keywords: ['musik', 'lied', 'akkorde', 'chordpro'],
                    run: insert('music', { chordpro: '' }),
                },
                {
                    value: 'excalidraw',
                    label: 'drawing',
                    icon: PencilRuler,
                    keywords: ['excalidraw', 'skizze', 'diagramm'],
                    run: () => insertSlashBlock(editor, () => insertExcalidraw(editor, {}, { select: true })),
                },
                {
                    value: 'outline',
                    label: 'outlineBlock',
                    icon: ListTree,
                    keywords: ['gliederung', 'outline', 'struktur', 'structure'],
                    run: insert('outline', { source: '' }),
                },
                {
                    value: 'mermaid',
                    label: 'mermaid',
                    icon: GitFork,
                    keywords: ['diagramm', 'flussdiagramm', 'flowchart'],
                    run: insert('mermaid', { source: MERMAID_EXAMPLE }),
                },
                {
                    value: 'chart',
                    label: 'chart',
                    icon: ChartNoAxesColumn,
                    keywords: ['chart', 'diagramm', 'daten', 'balken'],
                    run: insert('chart', { source: 'manual' }),
                },
                {
                    value: 'project_block',
                    label: 'project',
                    icon: FolderKanban,
                    keywords: ['project', 'aufgabe', 'tasks', 'unteraufgaben', 'gantt'],
                    run: insert('project_block', { view: 'overview' }),
                },
                {
                    value: 'property_block',
                    label: 'property',
                    icon: ListFilter,
                    keywords: ['eigenschaft', 'collection', 'wert'],
                    run: insert('property_block'),
                },
            ],
        },
    ];
    const groups = definitions.map((group) => ({
        label: t(group.label),
        items: group.items.map((item) => ({
            ...item,
            label: t(item.label),
            keywords: [
                ...new Set([...(item.keywords ?? []), t(item.label, { lng: 'de' }), t(item.label, { lng: 'en' })]),
            ],
        })),
    }));
    if (!actions.ideas) return groups;
    const allowed = new Set<string>([
        ...blocks.map((block) => block.type).filter((type) => type !== KEYS.toggle),
        'horizontal-rule',
        'link',
        'audio',
        'inline-code',
        'inline-superscript',
        'inline-subscript',
    ]);
    return groups
        .map((group) => ({ ...group, items: group.items.filter((item) => allowed.has(item.value)) }))
        .filter((group) => group.items.length);
}
