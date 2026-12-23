import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInstance } from 'i18next';
import {
    commandGroups,
    isCommandShortcut,
    localizedCommands,
    matchesCommand,
} from '../../../resources/js/components/workspace/commands.ts';
import de from '../../../resources/js/locales/de/editor.json' with { type: 'json' };
import en from '../../../resources/js/locales/en/editor.json' with { type: 'json' };

const i18n = createInstance();
await i18n.init({
    lng: 'de',
    resources: { de: { editor: de }, en: { editor: en } },
    interpolation: { escapeValue: false },
});
const t = i18n.getFixedT('de', 'editor');
const { commands, pageCommands } = localizedCommands(t);
const results = (query: string) =>
    commands.filter((item) => matchesCommand(item.title, item.code, query, commands)).map((item) => item.code);

test('commands match by hidden identifier, German title and partial words', () => {
    assert.deepEqual(results(''), [
        'todo',
        'new_page',
        'new_subpage',
        'new_date',
        'new_idea',
        'settings',
        'inbox',
        'calendar',
        'tasks',
        'ideas',
        'tags',
        'last_document',
    ]);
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
    const matches = pageCommands.filter(({ title, code }) => matchesCommand(title, code, 'tag hinzu', commands));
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
    const groups = commandGroups(options, ['settings', 'pdf'], 'Beispiel', t);
    assert.deepEqual(
        groups.map((group) => group.items.map((item) => item.value)),
        [['settings', 'pdf'], ['reminder'], ['todo']],
    );
    assert.equal(groups[1].label, 'Aktuelle Seite · Beispiel');
    assert.deepEqual(
        commandGroups(options.slice(0, 2), ['pdf', 'reminder'], '', t).map((group) => group.label),
        ['Befehle'],
    );
    for (const item of pageCommands) {
        assert.ok(matchesCommand(item.title, item.code, item.code, commands));
        assert.ok(matchesCommand(item.title, item.code, item.title, commands));
    }
});

test('translated titles and stable command codes find the same actions', () => {
    const translate = i18n.getFixedT('en', 'editor');
    const english = localizedCommands(translate);
    const all = [...english.commands, ...english.pageCommands];
    for (const action of all) {
        for (const query of [action.code, action.title]) {
            assert.deepEqual(
                all
                    .filter((item) => matchesCommand(item.title, item.code, query, english.commands))
                    .map((item) => item.code),
                [action.code],
            );
        }
    }
    assert.equal(
        commandGroups([{ value: 'reminder', page: true }], [], 'A & B', translate)[0].label,
        'Current page · A & B',
    );
});

test('navigation commands are grouped, searchable and deduplicated against recent commands', () => {
    const groups = commandGroups(
        commands.map(({ code }) => ({ value: code })),
        ['calendar'],
        '',
        t,
    );
    assert.deepEqual(
        groups.at(-1)?.items.map((item) => item.value),
        ['inbox', 'tasks', 'ideas', 'tags', 'last_document'],
    );
    assert.equal(groups.flatMap((group) => group.items).filter((item) => item.value === 'calendar').length, 1);
    assert.deepEqual(results('postbox'), ['inbox']);
    assert.deepEqual(results('letzten dok'), ['last_document']);
    assert.deepEqual(results('aufgaben'), ['tasks']);
});
