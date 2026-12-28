import assert from 'node:assert/strict';
import test from 'node:test';
import { history, indentLess, indentMore, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
    markerIcon,
    outlineExtensions,
    setMarker,
} from '../../../resources/js/components/editor/outline/extensions.ts';
import {
    branches,
    type Entry,
    levelColor,
    parseOutline,
    type Surface,
    settings,
    surfaces,
} from '../../../resources/js/components/editor/outline/model.ts';
import { highlightSource } from '../../../resources/js/components/editor/source-highlight.ts';
import { getSourceEditor } from '../../../resources/js/components/editor/source-registry.ts';

const source = `[A] (Hiob 1–2) Anfang
  [B] (Hiob 3) Klage
    [C] Diskussion
    [C′] Elihu
  [B′] Rede
[A′] Ende`;

test('outline syntax preserves free labels, missing fields, blank lines and unfinished input', () => {
    const entries = parseOutline(
        'Titel\r\n\n\t(Hiob 3) Klage\n[🎵] Lied\n  [:BookOpen:] (Joh 1) Text (Fortsetzung)\n[A',
    );
    assert.deepEqual(
        entries.map((e) => [e.level, e.marker, e.subtitle, e.title]),
        [
            [1, '', '', 'Titel'],
            [2, '', 'Hiob 3', 'Klage'],
            [1, '🎵', '', 'Lied'],
            [2, ':BookOpen:', 'Joh 1', 'Text (Fortsetzung)'],
            [1, '', '', '[A'],
        ],
    );
    assert.deepEqual(parseOutline(null), []);
    assert.ok(markerIcon(':Music:') && markerIcon(':BookOpen:'));
    assert.equal(markerIcon(':constructor:'), null);
    const tokens = highlightSource('outline', source);
    assert.deepEqual(
        tokens.map((t) => source.slice(t.start, t.start + t.text.length)),
        ['[A]', '(Hiob 1–2)', '[B]', '(Hiob 3)', '[C]', '[C′]', '[B′]', '[A′]'],
    );
});

test('both tree projections leave the six original entries and their order intact', () => {
    const entries = parseOutline(source);
    assert.deepEqual(
        entries.map((e) => e.level),
        [1, 2, 3, 3, 2, 1],
    );
    const tree = branches(entries, 'indent', String);
    assert.deepEqual(
        tree.map((n) => n.data.marker),
        ['A', 'A′'],
    );
    assert.deepEqual(
        tree[0].children.map((n) => n.data.marker),
        ['B', 'B′'],
    );
    assert.deepEqual(
        tree[0].children[0].children.map((n) => n.data.marker),
        ['C', 'C′'],
    );
    const grouped = branches(entries, 'level', String);
    assert.deepEqual(
        grouped.map((g) => g.children.map((n) => n.data.marker)),
        [
            ['A', 'A′'],
            ['B', 'B′'],
            ['C', 'C′'],
        ],
    );
    assert.deepEqual(entries, parseOutline(source));
});

function shape(items: (Surface | Entry)[]): unknown[] {
    return items.map((item) => ('items' in item ? shape(item.items) : item.marker));
}
test('nested surfaces preserve reading order, asymmetric runs and skipped levels', () => {
    assert.deepEqual(shape(surfaces(parseOutline(source))), [['A', ['B', ['C', 'C′'], 'B′'], 'A′']]);
    assert.deepEqual(shape(surfaces(parseOutline('[A]\n    [B]\n  [C]\n[D]'))), [['A', ['B'], ['C'], 'D']]);
});

test('all views share automatic colors, with per-level overrides and safe fallbacks', () => {
    const defaults = settings(undefined);
    for (const layout of ['outline', 'tree', 'diagram', 'concentric']) {
        const options = settings({ layout, colors: { 2: 'rose', 1: 'invalid' }, lines: false });
        assert.equal(levelColor(options, 1), levelColor(defaults, 1));
        assert.equal(levelColor(options, 2), 'rose');
        assert.equal(options.lines, false);
        assert.equal(options.layout, layout);
    }
    assert.equal(settings({ layout: 'constructor' }).layout, 'outline');
});

test('registry enables inline icons, editable source, undo and indentation commands', () => {
    const def = getSourceEditor('outline');
    assert.ok(def?.actions && def.inspector && def.toolbar && def.extensions);
    assert.equal(def.field, 'source');
    const view = {
        state: EditorState.create({ doc: '  [A] (Hiob 3) Klage', extensions: [history(), outlineExtensions] }),
        dispatch(spec) {
            view.state = view.state.update(spec).state;
        },
    } as EditorView;
    setMarker(view, ':BookOpen:');
    assert.equal(view.state.doc.toString(), '  [:BookOpen:] (Hiob 3) Klage');
    const count = () => view.state.facet(EditorView.decorations)[0].size;
    assert.equal(count(), 1);
    view.dispatch({ selection: { anchor: 4 } });
    assert.equal(count(), 0);
    undo(view);
    assert.equal(view.state.doc.toString(), '  [A] (Hiob 3) Klage');
    indentMore(view);
    assert.equal(parseOutline(view.state.doc.toString())[0].level, 3);
    indentLess(view);
    assert.equal(parseOutline(view.state.doc.toString())[0].level, 2);
});
