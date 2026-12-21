import { insertCallout } from '@platejs/callout';
import { insertCodeBlock } from '@platejs/code-block';
import { insertExcalidraw } from '@platejs/excalidraw';
import { insertFootnote } from '@platejs/footnote';
import { toggleColumnGroup } from '@platejs/layout';
import { insertEquation } from '@platejs/math';
import { TablePlugin } from '@platejs/table/react';
import { insertToc } from '@platejs/toc';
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
    { label: 'Text', type: KEYS.p, icon: Pilcrow },
    { label: 'Überschrift 1', type: KEYS.h1, icon: Heading1 },
    { label: 'Überschrift 2', type: KEYS.h2, icon: Heading2 },
    { label: 'Überschrift 3', type: KEYS.h3, icon: Heading3 },
    { label: 'Überschrift 4', type: KEYS.h4, icon: Heading4 },
    { label: 'Überschrift 5', type: KEYS.h5, icon: Heading5 },
    { label: 'Blockzitat', type: KEYS.blockquote, icon: Quote },
    { label: 'Aufzählung', type: KEYS.ul, icon: List },
    { label: 'Nummerierte Liste', type: KEYS.ol, icon: ListOrdered },
    { label: 'Aufgabenliste', type: KEYS.listTodo, icon: ListChecks },
    { label: 'Aufklappblock', type: KEYS.toggle, icon: ChevronRight },
];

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
        label: 'Hochgestellt',
        mark: 'superscript',
        icon: Superscript,
        keywords: ['superscript'],
    },
    { label: 'Tiefgestellt', mark: 'subscript', icon: Subscript, keywords: ['subscript'] },
    { label: 'Inline-Code', mark: 'code', icon: Code2, keywords: ['inline code'] },
    { label: 'Tastatur', mark: 'kbd', icon: Keyboard, keywords: ['keyboard', 'taste', 'kbd'] },
];

export function blockMenu(
    editor: PlateEditor,
    actions: ContextType<typeof SlashActions>,
): { label: string; items: BlockCommand[] }[] {
    const insert =
        (type: string, props: Record<string, string> = {}) =>
        () =>
            insertSlashBlock(editor, () =>
                editor.tf.insertNodes({ type, ...props, children: [{ text: '' }] }, { select: true }),
            );
    const groups: { label: string; items: BlockCommand[] }[] = [
        {
            label: 'Text und Layout',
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
                              label: 'Tag',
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
                    keywords,
                    value: `inline-${mark}`,
                    run: () => {
                        if (mark === 'superscript') editor.tf.removeMark('subscript');
                        if (mark === 'subscript') editor.tf.removeMark('superscript');
                        editor.tf.addMarks({ [mark]: true });
                    },
                })),
                {
                    value: 'horizontal-rule',
                    label: 'Trennlinie',
                    icon: Minus,
                    hint: '---',
                    keywords: ['linie', 'trennstrich', 'divider', 'horizontal'],
                    run: insert(KEYS.hr),
                },
                {
                    value: 'code-block',
                    label: 'Code',
                    icon: Code2,
                    run: () => insertSlashBlock(editor, () => insertCodeBlock(editor)),
                },
                {
                    value: 'columns-2',
                    label: '2 Spalten',
                    icon: Columns2,
                    keywords: ['spalten', 'columns'],
                    run: () => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 2 })),
                },
                {
                    value: 'columns-3',
                    label: '3 Spalten',
                    icon: Columns3,
                    keywords: ['spalten', 'columns'],
                    run: () => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 3 })),
                },
                {
                    value: 'toc',
                    label: 'Inhaltsverzeichnis',
                    icon: ListTree,
                    keywords: ['inhalt', 'übersicht', 'toc'],
                    run: () => insertSlashBlock(editor, () => insertToc(editor, { select: true })),
                },
                {
                    value: 'equation',
                    label: 'Formel',
                    icon: Radical,
                    keywords: ['latex', 'mathematik', 'gleichung'],
                    run: () => insertSlashBlock(editor, () => insertEquation(editor, { select: true })),
                },
                {
                    value: 'callout',
                    label: 'Callout',
                    icon: Lightbulb,
                    keywords: ['hinweis', 'info'],
                    run: () => insertSlashBlock(editor, () => insertCallout(editor, { icon: '💡', select: true })),
                },
                {
                    value: 'table',
                    label: 'Tabelle',
                    icon: Table,
                    run: () =>
                        insertSlashBlock(editor, () =>
                            editor.getTransforms(TablePlugin).insert.table({}, { select: true }),
                        ),
                },
            ],
        },
        {
            label: 'Links und Verweise',
            items: [
                {
                    value: 'footnote',
                    label: 'Fußnote',
                    icon: Footprints,
                    keywords: ['fussnote', 'footnote'],
                    run: () => insertFootnote(editor),
                },
                { value: 'link', label: 'Link', icon: Link, run: actions.openLink },
                {
                    value: 'block-reference',
                    label: 'Blockreferenz',
                    icon: Blocks,
                    keywords: ['block', 'referenz', 'einbinden'],
                    run: insert('block_embed', { url: '' }),
                },
                {
                    value: 'child-pages',
                    label: 'Unterseiten als Karten',
                    icon: LayoutGrid,
                    keywords: ['unterseiten', 'karten', 'übersicht'],
                    run: insert('child_pages'),
                },
                { value: 'verweis', label: 'Verweis', icon: FileText, run: () => actions.openReference() },
                {
                    value: 'bibelstelle',
                    label: 'Bibelstelle',
                    icon: BookOpen,
                    keywords: ['bibel', 'bible', 'vers'],
                    run: actions.openBible,
                },
            ],
        },
        {
            label: 'Einbettungen',
            items: [
                { value: 'image', label: 'Bild', icon: Image, run: actions.openImage },
                {
                    value: 'datei',
                    label: 'Datei',
                    icon: FileDown,
                    keywords: ['download', 'file', 'anhang', 'pdf'],
                    run: actions.openFile,
                },
                {
                    value: 'audio',
                    label: 'Audio',
                    icon: Headphones,
                    keywords: ['aufnahme', 'mikrofon', 'mp3'],
                    run: actions.openAudio,
                },
                {
                    value: 'youtube',
                    label: 'YouTube-Video',
                    icon: Video,
                    keywords: ['video', 'einbetten'],
                    run: insert(KEYS.mediaEmbed, { url: '' }),
                },
                {
                    value: 'music',
                    label: 'Musik',
                    icon: Music,
                    keywords: ['musik', 'lied', 'akkorde', 'chordpro'],
                    run: insert('music', { chordpro: '' }),
                },
                {
                    value: 'excalidraw',
                    label: 'Zeichnung',
                    icon: PencilRuler,
                    keywords: ['excalidraw', 'skizze', 'diagramm'],
                    run: () => insertSlashBlock(editor, () => insertExcalidraw(editor, {}, { select: true })),
                },
                {
                    value: 'mermaid',
                    label: 'Mermaid',
                    icon: GitFork,
                    keywords: ['diagramm', 'flussdiagramm', 'flowchart'],
                    run: insert('mermaid', { source: MERMAID_EXAMPLE }),
                },
                {
                    value: 'chart',
                    label: 'Diagramm',
                    icon: ChartNoAxesColumn,
                    keywords: ['chart', 'diagramm', 'daten', 'balken'],
                    run: insert('chart', { source: 'manual' }),
                },
                {
                    value: 'project_block',
                    label: 'Projekt',
                    icon: FolderKanban,
                    keywords: ['project', 'aufgabe', 'tasks', 'unteraufgaben', 'gantt'],
                    run: insert('project_block', { view: 'overview' }),
                },
                {
                    value: 'property_block',
                    label: 'Property',
                    icon: ListFilter,
                    keywords: ['eigenschaft', 'collection', 'wert'],
                    run: insert('property_block'),
                },
            ],
        },
    ];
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
