import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Compartment, type Extension, StateField } from '@codemirror/state';
import {
    Decoration,
    EditorView,
    highlightActiveLine,
    keymap,
    lineNumbers,
    placeholder,
    type ViewUpdate,
} from '@codemirror/view';
import { highlightSource, type SourceLanguage } from './source-highlight';

const theme = EditorView.theme({
    '&': { height: '100%', color: 'var(--foreground)', backgroundColor: 'var(--background)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-mono)', fontSize: '14px', lineHeight: '1.6' },
    '.cm-content': { caretColor: 'var(--foreground)', padding: '8px 0' },
    '.cm-line': { padding: '0 12px' },
    '.cm-gutters': {
        backgroundColor: 'var(--background)',
        color: 'var(--muted-foreground)',
        borderColor: 'var(--border)',
        padding: '0 4px',
    },
    '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--muted) 55%, transparent)' },
    '.cm-placeholder': { color: 'var(--muted-foreground)' },
});

export type CodeSyntax = { language: SourceLanguage; placeholder: string };
const syntax = new Compartment();

function syntaxExtensions(language: SourceLanguage, hint: string) {
    function marks(text: string) {
        return Decoration.set(
            highlightSource(language, text).flatMap((token) => {
                if (token.kind === 'text') return [];
                const cls =
                    token.kind === 'comment'
                        ? 'text-muted-foreground italic'
                        : token.kind === 'directive'
                          ? 'text-violet-700 dark:text-violet-400'
                          : token.kind === 'number'
                            ? 'text-amber-700 dark:text-amber-400'
                            : token.kind === 'unit' || token.kind === 'element'
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-blue-700 dark:text-blue-400';
                return [Decoration.mark({ class: cls }).range(token.start, token.start + token.text.length)];
            }),
        );
    }
    return [
        placeholder(hint),
        StateField.define({
            create: (state) => marks(state.doc.toString()),
            update: (value, tr) => (tr.docChanged ? marks(tr.newDoc.toString()) : value),
            provide: (field) => EditorView.decorations.from(field),
        }),
    ];
}

// Reconfigure decorations and the placeholder without replacing the document or undo history.
export function setCodeSyntax(view: EditorView, { language, placeholder }: CodeSyntax) {
    view.dispatch({ effects: syntax.reconfigure(syntaxExtensions(language, placeholder)) });
}

export function createCodeEditor(
    parent: HTMLElement,
    language: SourceLanguage,
    label: string,
    hint: string,
    doc: string,
    onChange: (update: ViewUpdate) => void,
    extensions: Extension = [],
) {
    return new EditorView({
        parent,
        doc,
        extensions: [
            theme,
            lineNumbers(),
            highlightActiveLine(),
            history(),
            extensions,
            keymap.of([...defaultKeymap, ...historyKeymap]),
            EditorView.contentAttributes.of({
                'aria-label': label,
                spellcheck: 'false',
                autocorrect: 'off',
                autocapitalize: 'off',
            }),
            syntax.of(syntaxExtensions(language, hint)),
            EditorView.updateListener.of((update) => {
                onChange(update);
            }),
        ],
    });
}
