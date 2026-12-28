import assert from 'node:assert/strict';
import { test } from 'node:test';
import { history, redo, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { formatMusic } from '../../../resources/js/components/editor/music.ts';
import { arrangedSource, occurrence, scanSong } from '../../../resources/js/components/editor/music-arrangement.ts';
import {
    musicHistory,
    replaceSong,
    setArrangement,
    songState,
} from '../../../resources/js/components/editor/music-history.ts';
import fixture from '../../Fixtures/music-arrangement.json' with { type: 'json' };

const verse = '{start_of_verse}\nAlpha\n{end_of_verse}';
const chorus = '{soc: Test}\nBeta\n\nGamma\n{eoc}';
const source = [verse, chorus, '{chorus}'].join('\n');
function session(doc = source) {
    let state = EditorState.create({ doc, extensions: [history(), musicHistory(scanSong(doc).arrangement)] });
    const view = {
        get state() {
            return state;
        },
        dispatch(tr) {
            state = tr.state ?? state.update(tr).state;
        },
    };
    return {
        view,
        plan: () => state.field(songState).arrangement,
        edit: (changes) => view.dispatch({ changes }),
        output: () => arrangedSource(state.doc.toString(), state.field(songState).arrangement),
    };
}
test('only marked sections enter the fundus and chorus references reuse a single ID', () => {
    const { arrangement: a, invalid } = scanSong(`{title: Test}\n${source}`);
    assert.deepEqual(invalid, []);
    assert.equal(a.parts.length, 2);
    assert.equal(a.parts[1].label, 'Test');
    assert.equal(a.order[1].part, a.order[2].part);
    assert.notEqual(a.order[1].id, a.order[2].id);
    assert.deepEqual(scanSong(`${verse}\nfree`).invalid, [4]);
    assert.deepEqual(scanSong('{start_of_bridge}\ntext').invalid, [1]);
    assert.equal(scanSong('{sov}\nA\n{eov}\n{sob}\nB\n{eob}').arrangement.parts.length, 2);
});
test('editor and PDF share an arrangement fixture without duplicating metadata or chorus directives', () => {
    const result = arrangedSource(fixture.chordpro, fixture.arrangement);
    assert.deepEqual(
        result.split('\n').filter((l) => l && !l.startsWith('{')),
        ['Beta', 'Alpha', 'Beta'],
    );
    assert.equal(result.match(/title/g)?.length, 1);
    assert.equal(formatMusic(result, null, 0).title, 'Test');
    assert.equal(arrangedSource(source, null), source);
});
test('inserting before an existing verse retains identity and typing updates every repeat', () => {
    const { plan, edit, output } = session();
    const first = plan().parts[0].id;
    const prefix = `${verse.replace('Alpha', 'Delta')}\n`;
    edit({ from: 0, insert: prefix });
    assert.equal(plan().parts[1].id, first);
    assert.doesNotMatch(output(), /Delta/);
    const at = prefix.length + source.indexOf('Beta');
    edit({ from: at, to: at + 4, insert: 'Edited' });
    assert.equal(output().match(/Edited/g)?.length, 2);
    edit({ from: 0, insert: 'free\n' });
    assert.doesNotMatch(output(), /free/);
    assert.equal(
        arrangedSource(`free\n${prefix}${source.replace('Beta', 'Edited')}`, JSON.parse(JSON.stringify(plan()))),
        output(),
    );
});
test('cut and paste preserves a unique moved section, missing parts skip and ambiguous matches stay missing', () => {
    const { plan, edit, output, view } = session();
    const id = plan().parts[0].id;
    edit({ from: 0, to: verse.length + 1 });
    assert.equal(plan().parts.find((p) => p.id === id).start, -1);
    assert.doesNotMatch(output(), /Alpha/);
    edit({ from: view.state.doc.length, insert: `\n${verse}` });
    assert.match(output(), /^\{start_of_verse/);
    const ambiguous = session();
    ambiguous.edit({ from: 0, to: verse.length + 1 });
    ambiguous.edit({ from: 0, insert: `${verse}\n${verse}\n` });
    assert.doesNotMatch(ambiguous.output(), /Alpha/);
});
test('arrangement edits, reset and replacement undo and redo with the text', () => {
    const { view, plan, output } = session();
    const a = plan();
    setArrangement(view, { ...a, order: [...a.order, occurrence(a.parts[1].id)] });
    assert.equal(output().match(/Beta/g)?.length, 3);
    undo(view);
    assert.equal(output().match(/Beta/g)?.length, 2);
    redo(view);
    assert.equal(output().match(/Beta/g)?.length, 3);
    view.dispatch({ ...replaceSong(), changes: { from: 0, to: source.length, insert: verse } });
    assert.equal(plan(), null);
    undo(view);
    assert.equal(output().match(/Beta/g)?.length, 3);
    setArrangement(view, null);
    assert.equal(output(), source);
});

test('undoing grouped typing restores the original section boundaries', () => {
    const { view, output } = session();
    const before = output();
    for (let i = 0; i < 2; i++) view.dispatch({ userEvent: 'input.type', changes: { from: i, insert: '\n' } });
    undo(view);
    assert.equal(view.state.doc.toString(), source);
    assert.equal(output(), before);
});
