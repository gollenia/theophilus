import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    commandGroups,
    commands,
    isCommandShortcut,
    matchesCommand,
    pageCommands,
} from '../../../resources/js/components/workspace/commands.ts';

const results = (query: string) =>
    commands.filter((item) => matchesCommand(item.title, item.code, query)).map((item) => item.code);

test('commands match by hidden identifier, German title and partial words', () => {
    assert.deepEqual(results(''), ['todo', 'new_page', 'new_subpage', 'new_date', 'new_idea', 'settings']);
    for (const { title, code } of commands) {
        assert.deepEqual(results(code), [code]);
        assert.deepEqual(results(title), [code]);
        assert.ok(!title.includes(code));
    }
    assert.deepEqual(results('  AUFG   neu '), ['todo']);
    assert.deepEqual(results('NEW_'), ['new_page', 'new_subpage', 'new_date', 'new_idea']);
    assert.deepEqual(results('xyz'), []);
});

test('Tag hinzufügen is a page action and can be found by partial words', () => {
    const matches = pageCommands.filter(({ title, code }) => matchesCommand(title, code, 'tag hinzu'));
    assert.deepEqual(
        matches.map(({ code, title }) => [code, title]),
        [['add_tag', 'Tag hinzufügen']],
    );
    assert.deepEqual(results('tag hinzu'), []);
});

test('palette shortcut leaves regular search, printing and composing text alone', () => {
    const event = { key: 'K', ctrlKey: true, shiftKey: true } as KeyboardEvent;
    assert.ok(isCommandShortcut(event));
    assert.ok(!isCommandShortcut({ ...event, key: 'P' }));
    assert.ok(isCommandShortcut({ ...event, ctrlKey: false, metaKey: true, key: 'k' }));
    assert.ok(!isCommandShortcut({ ...event, shiftKey: false }));
    assert.ok(!isCommandShortcut({ ...event, isComposing: true }));
    assert.ok(!isCommandShortcut({ ...event, altKey: true }));
});

test('recent commands stay unique and unavailable page actions are omitted', () => {
    const options = [
        { value: 'todo' },
        { value: 'settings' },
        { value: 'pdf', page: true },
        { value: 'reminder', page: true },
    ];
    const groups = commandGroups(options, ['settings', 'pdf'], 'Beispiel');
    assert.deepEqual(
        groups.map((group) => group.items.map((item) => item.value)),
        [['settings', 'pdf'], ['reminder'], ['todo']],
    );
    assert.equal(groups[1].label, 'Aktuelle Seite · Beispiel');
    assert.deepEqual(
        commandGroups(options.slice(0, 2), ['pdf', 'reminder'], '').map((group) => group.label),
        ['Befehle'],
    );
    for (const item of pageCommands) {
        assert.ok(matchesCommand(item.title, item.code, item.code));
        assert.ok(matchesCommand(item.title, item.code, item.title));
    }
});
