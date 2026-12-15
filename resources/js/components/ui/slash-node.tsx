import { insertCallout } from '@platejs/callout';
import { insertCodeBlock } from '@platejs/code-block';
import { insertExcalidraw } from '@platejs/excalidraw';
import { insertFootnote } from '@platejs/footnote';
import { toggleColumnGroup } from '@platejs/layout';
import { insertEquation } from '@platejs/math';
import { TablePlugin } from '@platejs/table/react';
import { insertToc } from '@platejs/toc';
import { TogglePlugin } from '@platejs/toggle/react';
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
    Radical,
    SlidersHorizontal,
    Subscript,
    Superscript,
    Table,
    Tag,
    Video,
} from 'lucide-react';
import { KEYS, type TComboboxInputElement } from 'platejs';
import { PlateElement, type PlateElementProps } from 'platejs/react';
import { createContext, useContext } from 'react';
import { insertSlashBlock } from '@/components/editor/insert-slash-block';
import {
    interactiveChartExample,
    interactiveExample,
    interactiveFunctionExample,
    interactiveInputsExample,
    interactiveQuizExample,
    interactiveSvgExample,
} from '@/components/editor/interactive-example';
import { MERMAID_EXAMPLE } from '@/components/editor/plugins/mermaid-kit';
import { toggleContentIndent } from '@/components/editor/toggle-structure';
import {
    InlineCombobox,
    InlineComboboxContent,
    InlineComboboxEmpty,
    InlineComboboxGroup,
    InlineComboboxGroupLabel,
    InlineComboboxInput,
    InlineComboboxItem,
} from './inline-combobox';

const blocks = [
    { label: 'Text', type: KEYS.p, icon: Pilcrow },
    { label: 'Überschrift 1', type: KEYS.h1, icon: Heading1 },
    { label: 'Überschrift 2', type: KEYS.h2, icon: Heading2 },
    { label: 'Überschrift 3', type: KEYS.h3, icon: Heading3 },
    { label: 'Überschrift 4', type: KEYS.h4, icon: Heading4 },
    { label: 'Überschrift 5', type: KEYS.h5, icon: Heading5 },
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
    [KEYS.ul]: '-',
    [KEYS.ol]: '1.',
    [KEYS.listTodo]: '[]',
};

function MarkdownHint({ children, description }: { children: string; description: string }) {
    return (
        <span className="ml-auto pl-2 font-mono text-xs text-muted-foreground">
            <span aria-hidden="true">{children}</span>
            <span className="sr-only">{description}</span>
        </span>
    );
}

function ItemIcon({ icon: Icon }: { icon: LucideIcon }) {
    return <Icon aria-hidden="true" className="mr-2 size-4 shrink-0 text-muted-foreground" />;
}

export const SlashActions = createContext<{
    openReference: () => void;
    openLink: () => void;
    openImage: () => void;
    openFile: () => void;
    openAudio: () => void;
    openBible: () => void;
}>({
    openReference: () => {},
    openLink: () => {},
    openImage: () => {},
    openFile: () => {},
    openAudio: () => {},
    openBible: () => {},
});

export function SlashInputElement(props: PlateElementProps<TComboboxInputElement>) {
    const { editor, element } = props;
    const actions = useContext(SlashActions);
    return (
        <PlateElement {...props} as="span">
            <InlineCombobox element={element} trigger="/">
                <InlineComboboxInput />
                <InlineComboboxContent className="[&_[role=option]]:h-9">
                    <InlineComboboxEmpty>Keine Ergebnisse</InlineComboboxEmpty>
                    <InlineComboboxGroup>
                        <InlineComboboxGroupLabel>Text und Layout</InlineComboboxGroupLabel>
                        {blocks.map(({ label, type, icon }) => (
                            <InlineComboboxItem
                                key={type}
                                value={type}
                                label={label}
                                onClick={() => {
                                    const list = type === KEYS.ul || type === KEYS.ol || type === KEYS.listTodo;
                                    const entry = editor.api.block();
                                    const block = entry?.[0];
                                    const insideToggle = entry
                                        ? toggleContentIndent(editor.children, entry[1][0]) !== undefined
                                        : false;
                                    const currentIndent = Number(block?.indent ?? 0);
                                    editor.tf.setNodes(
                                        list
                                            ? {
                                                  type: KEYS.p,
                                                  indent: insideToggle
                                                      ? Math.max(1, currentIndent + (block?.listStyleType ? 0 : 1))
                                                      : 1,
                                                  listStyleType: type,
                                              }
                                            : { type },
                                        { match: (node) => editor.api.isBlock(node) },
                                    );
                                    if (!list) {
                                        if (!insideToggle) {
                                            editor.tf.unsetNodes('indent', {
                                                match: (node) => editor.api.isBlock(node),
                                            });
                                        } else if (block?.listStyleType && currentIndent > 1) {
                                            editor.tf.setNodes(
                                                { indent: currentIndent - 1 },
                                                { match: (node) => editor.api.isBlock(node) },
                                            );
                                        } else if (block?.listStyleType) {
                                            editor.tf.unsetNodes('indent', {
                                                match: (node) => editor.api.isBlock(node),
                                            });
                                        }
                                        editor.tf.unsetNodes(['listStyleType'], {
                                            match: (node) => editor.api.isBlock(node),
                                        });
                                    }
                                    if (type === KEYS.toggle && typeof block?.id === 'string') {
                                        editor.getApi(TogglePlugin).toggle.toggleIds([block.id], true);
                                        const entry = editor.api.block();
                                        if (entry && entry[1].length === 1) {
                                            const index = entry[1][0];
                                            const next = editor.children[index + 1];
                                            const toggleIndent = Number(entry[0].indent ?? 0);
                                            if (!next || Number(next.indent ?? 0) <= toggleIndent) {
                                                editor.tf.insertNodes(
                                                    {
                                                        type: KEYS.p,
                                                        indent: toggleIndent + 1,
                                                        children: [{ text: '' }],
                                                    },
                                                    { at: [index + 1], select: false },
                                                );
                                            }
                                        }
                                    }
                                }}
                            >
                                <ItemIcon icon={icon} />
                                {label}
                                {markdownHints[type] && (
                                    <MarkdownHint
                                        description={`Markdown: ${markdownHints[type]}, gefolgt von einer Leertaste`}
                                    >
                                        {markdownHints[type]}
                                    </MarkdownHint>
                                )}
                            </InlineComboboxItem>
                        ))}
                        {[
                            {
                                label: 'Hochgestellt',
                                mark: 'superscript',
                                icon: Superscript,
                                keywords: ['superscript'],
                            },
                            { label: 'Tiefgestellt', mark: 'subscript', icon: Subscript, keywords: ['subscript'] },
                            { label: 'Inline-Code', mark: 'code', icon: Code2, keywords: ['inline code'] },
                            { label: 'Tastatur', mark: 'kbd', icon: Keyboard, keywords: ['keyboard', 'taste', 'kbd'] },
                            { label: 'Tag', mark: 'tagColor', icon: Tag, keywords: ['label', 'etikett'] },
                        ].map(({ label, mark, icon, keywords }) => (
                            <InlineComboboxItem
                                key={mark}
                                value={`inline-${mark}`}
                                label={label}
                                keywords={keywords}
                                onClick={() => {
                                    if (mark === 'superscript') editor.tf.removeMark('subscript');
                                    if (mark === 'subscript') editor.tf.removeMark('superscript');
                                    editor.tf.addMarks({ [mark]: mark === 'tagColor' ? 'blue' : true });
                                }}
                            >
                                <ItemIcon icon={icon} />
                                {label}
                            </InlineComboboxItem>
                        ))}
                        <InlineComboboxItem
                            value="horizontal-rule"
                            label="Trennlinie"
                            keywords={['linie', 'trennstrich', 'divider', 'horizontal']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: KEYS.hr, children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={Minus} />
                            Trennlinie
                            <MarkdownHint description="Markdown: drei Bindestriche">---</MarkdownHint>
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="code-block"
                            label="Code"
                            onClick={() => insertSlashBlock(editor, () => insertCodeBlock(editor))}
                        >
                            <ItemIcon icon={Code2} />
                            Code
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="columns-2"
                            label="2 Spalten"
                            keywords={['spalten', 'columns']}
                            onClick={() => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 2 }))}
                        >
                            <ItemIcon icon={Columns2} />2 Spalten
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="columns-3"
                            label="3 Spalten"
                            keywords={['spalten', 'columns']}
                            onClick={() => insertSlashBlock(editor, () => toggleColumnGroup(editor, { columns: 3 }))}
                        >
                            <ItemIcon icon={Columns3} />3 Spalten
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="toc"
                            label="Inhaltsverzeichnis"
                            keywords={['inhalt', 'übersicht', 'toc']}
                            onClick={() => insertSlashBlock(editor, () => insertToc(editor, { select: true }))}
                        >
                            <ItemIcon icon={ListTree} />
                            Inhaltsverzeichnis
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="equation"
                            label="Formel"
                            keywords={['latex', 'mathematik', 'gleichung']}
                            onClick={() => insertSlashBlock(editor, () => insertEquation(editor, { select: true }))}
                        >
                            <ItemIcon icon={Radical} />
                            Formel
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="callout"
                            label="Callout"
                            keywords={['hinweis', 'info']}
                            onClick={() =>
                                insertSlashBlock(editor, () => insertCallout(editor, { icon: '💡', select: true }))
                            }
                        >
                            <ItemIcon icon={Lightbulb} />
                            Callout
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="table"
                            label="Tabelle"
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.getTransforms(TablePlugin).insert.table({}, { select: true }),
                                )
                            }
                        >
                            <ItemIcon icon={Table} />
                            Tabelle
                        </InlineComboboxItem>
                    </InlineComboboxGroup>
                    <InlineComboboxGroup>
                        <InlineComboboxGroupLabel>Links und Verweise</InlineComboboxGroupLabel>
                        <InlineComboboxItem
                            value="footnote"
                            label="Fußnote"
                            keywords={['fussnote', 'footnote']}
                            onClick={() => insertFootnote(editor)}
                        >
                            <ItemIcon icon={Footprints} />
                            Fußnote
                        </InlineComboboxItem>
                        <InlineComboboxItem value="link" label="Link" onClick={actions.openLink}>
                            <ItemIcon icon={Link} />
                            Link
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="block-reference"
                            label="Blockreferenz"
                            keywords={['block', 'referenz', 'einbinden']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'block_embed', url: '', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={Blocks} />
                            Blockreferenz
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="child-pages"
                            label="Unterseiten als Karten"
                            keywords={['unterseiten', 'karten', 'übersicht']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'child_pages', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={LayoutGrid} />
                            Unterseiten als Karten
                        </InlineComboboxItem>
                        <InlineComboboxItem value="verweis" label="Verweis" onClick={actions.openReference}>
                            <ItemIcon icon={FileText} />
                            Verweis
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="bibelstelle"
                            label="Bibelstelle"
                            keywords={['bibel', 'bible', 'vers']}
                            onClick={actions.openBible}
                        >
                            <ItemIcon icon={BookOpen} />
                            Bibelstelle
                        </InlineComboboxItem>
                    </InlineComboboxGroup>
                    <InlineComboboxGroup>
                        <InlineComboboxGroupLabel>Einbettungen</InlineComboboxGroupLabel>
                        <InlineComboboxItem value="image" label="Bild" onClick={actions.openImage}>
                            <ItemIcon icon={Image} />
                            Bild
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="datei"
                            label="Datei"
                            keywords={['download', 'file', 'anhang', 'pdf']}
                            onClick={actions.openFile}
                        >
                            <ItemIcon icon={FileDown} />
                            Datei
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="audio"
                            label="Audio"
                            keywords={['aufnahme', 'mikrofon', 'mp3']}
                            onClick={actions.openAudio}
                        >
                            <ItemIcon icon={Headphones} />
                            Audio
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="youtube"
                            label="YouTube-Video"
                            keywords={['video', 'einbetten']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: KEYS.mediaEmbed, url: '', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={Video} />
                            YouTube-Video
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="music"
                            label="Musik"
                            keywords={['musik', 'lied', 'akkorde', 'chordpro']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'music', chordpro: '', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={Music} />
                            Musik
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="excalidraw"
                            label="Zeichnung"
                            keywords={['excalidraw', 'skizze', 'diagramm']}
                            onClick={() =>
                                insertSlashBlock(editor, () => insertExcalidraw(editor, {}, { select: true }))
                            }
                        >
                            <ItemIcon icon={PencilRuler} />
                            Zeichnung
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive"
                            label="Interaktiver Rechner"
                            keywords={['slider', 'rechner', 'interaktiv']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={SlidersHorizontal} />
                            Interaktiver Rechner
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive-quiz"
                            label="Interaktive Lernaufgabe"
                            keywords={['quiz', 'frage', 'antwort']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveQuizExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={ListChecks} />
                            Interaktive Lernaufgabe
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive-inputs"
                            label="Interaktive Eingaben"
                            keywords={['zahl', 'schalter', 'auswahl']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveInputsExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={SlidersHorizontal} />
                            Interaktive Eingaben
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive-svg"
                            label="Interaktive Grafik"
                            keywords={['svg', 'grafik', 'zeiger']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveSvgExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={SlidersHorizontal} />
                            Interaktive Grafik
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive-function"
                            label="Interaktiver Funktionsgraph"
                            keywords={['funktion', 'graph', 'mathematik']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveFunctionExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={ChartNoAxesColumn} />
                            Interaktiver Funktionsgraph
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="interactive-chart"
                            label="Interaktives Diagramm"
                            keywords={['chart', 'diagramm', 'slider']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        {
                                            type: 'interactive',
                                            schemaVersion: 1,
                                            spec: structuredClone(interactiveChartExample),
                                            children: [{ text: '' }],
                                        },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={ChartNoAxesColumn} />
                            Interaktives Diagramm
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="mermaid"
                            label="Mermaid"
                            keywords={['diagramm', 'flussdiagramm', 'flowchart']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'mermaid', source: MERMAID_EXAMPLE, children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={GitFork} />
                            Mermaid
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="chart"
                            label="Diagramm"
                            keywords={['chart', 'diagramm', 'daten', 'balken']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'chart', source: 'manual', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={ChartNoAxesColumn} />
                            Diagramm
                        </InlineComboboxItem>
                        <InlineComboboxItem
                            value="property_block"
                            label="Property"
                            keywords={['eigenschaft', 'collection', 'wert']}
                            onClick={() =>
                                insertSlashBlock(editor, () =>
                                    editor.tf.insertNodes(
                                        { type: 'property_block', children: [{ text: '' }] },
                                        { select: true },
                                    ),
                                )
                            }
                        >
                            <ItemIcon icon={ListFilter} />
                            Property
                        </InlineComboboxItem>
                    </InlineComboboxGroup>
                </InlineComboboxContent>
            </InlineCombobox>
            {props.children}
        </PlateElement>
    );
}
