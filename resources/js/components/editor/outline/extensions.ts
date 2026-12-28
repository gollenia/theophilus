import { indentWithTab } from '@codemirror/commands';
import { type EditorState, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, WidgetType } from '@codemirror/view';
import { icons, Music } from 'lucide-react';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { prefix } from './model.ts';

export function markerIcon(marker: string) {
    const name = marker.match(/^:([A-Za-z0-9]+):$/)?.[1];
    // Lucide lists Music under its canonical name EighthNotes.
    if (name === 'Music') return Music;
    return name && Object.hasOwn(icons, name) ? icons[name as keyof typeof icons] : null;
}

const iconRoots = new WeakMap<HTMLElement, Root>();

class IconWidget extends WidgetType {
    name: string;
    constructor(name: string) {
        super();
        this.name = name;
    }
    eq(other: IconWidget) {
        return this.name === other.name;
    }
    toDOM(view: EditorView) {
        const span = document.createElement('span');
        const Icon = markerIcon(this.name);
        span.title = this.name;
        if (Icon) {
            span.className = 'cursor-text';
            span.addEventListener('click', () => {
                const from = view.posAtDOM(span);
                view.dispatch({ selection: { anchor: from + 2, head: from + this.name.length } });
                view.focus();
            });
            const root = createRoot(span);
            iconRoots.set(span, root);
            root.render(createElement(Icon, { size: 16, className: 'inline-block', 'aria-label': this.name }));
        }
        return span;
    }
    destroy(dom: HTMLElement) {
        const root = iconRoots.get(dom);
        queueMicrotask(() => root?.unmount());
    }
}

function decorations(state: EditorState) {
    const spans = [];
    for (let i = 1; i <= state.doc.lines; i++) {
        const line = state.doc.line(i);
        const match = line.text.match(prefix);
        if (!match?.[2] || !markerIcon(match[2])) continue;
        const from = line.from + match[1].length;
        const to = from + match[2].length + 2;
        if (state.selection.ranges.some((range) => range.from < to && range.to > from)) continue;
        spans.push(Decoration.replace({ widget: new IconWidget(match[2]) }).range(from, to));
    }
    return Decoration.set(spans);
}

export const outlineExtensions = [
    keymap.of([indentWithTab]),
    StateField.define({
        create: decorations,
        update: (value, tr) => (tr.docChanged || tr.selection ? decorations(tr.state) : value),
        provide: (field) => EditorView.decorations.from(field),
    }),
];

export function setMarker(view: EditorView, marker: string) {
    const line = view.state.doc.lineAt(view.state.selection.main.head);
    const match = line.text.match(prefix);
    const from = line.from + (match?.[1].length ?? 0);
    const to = from + (match?.[2] === undefined ? 0 : match[2].length + 2);
    const insert = `[${marker}]${to === from ? ' ' : ''}`;
    view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
        scrollIntoView: true,
        userEvent: 'input',
    });
}
