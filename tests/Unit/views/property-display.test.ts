import assert from 'node:assert/strict';
import test from 'node:test';
import {
    blockFields,
    propertyMode,
    propertyModes,
    repeaterActions,
} from '../../../resources/js/components/editor/property-display.ts';

test('property displays preserve existing modes and restrict structured modes by type', () => {
    for (const mode of ['value', 'label', 'card']) assert.equal(propertyMode('repeater', mode), mode);
    for (const type of ['tags', 'relation', 'multi_select', 'repeater'] as const)
        assert.equal(propertyMode(type, 'list'), 'list');
    assert.equal(propertyMode('text', 'table'), 'value');
    assert.equal(propertyMode('catalog', 'list'), 'value');
    assert.equal(propertyMode('catalog', 'list', true), 'list');
    assert.equal(propertyMode('repeater', 'table'), 'table');
    assert.deepEqual(propertyModes('catalog').slice(3), ['icon', 'details']);
});
test('field order and visibility survive renamed, added and removed fields', () => {
    const fields = ['food', 'grams', 'energy'].map((key) => ({
        key,
        label: key.toUpperCase(),
        type: 'number' as const,
    }));
    const { all, visible } = blockFields(fields, ['grams', 'removed', 'food', 'grams'], ['food']);
    assert.deepEqual(
        all.map((f) => f.key),
        ['grams', 'food', 'energy'],
    );
    assert.deepEqual(
        visible.map((f) => f.key),
        ['grams', 'energy'],
    );
    assert.deepEqual(
        blockFields(
            fields,
            [],
            fields.map((f) => f.key),
        ).visible,
        fields,
    );
});

test('repeater actions require an editable list or table and independent opt-ins', () => {
    const both = { allowAddRows: true, allowEditRows: true };
    const none = { add: false, edit: false, duplicate: false };
    for (const mode of ['list', 'table']) {
        const actions = (settings: Partial<typeof both>, count = 2) =>
            repeaterActions('repeater', mode, true, settings, count);
        assert.deepEqual(actions({}), none);
        assert.deepEqual(actions({ allowAddRows: true }), { ...none, add: true });
        assert.deepEqual(actions({ allowEditRows: true }), { ...none, edit: true });
        assert.deepEqual(actions(both), { add: true, edit: true, duplicate: true });
        assert.deepEqual(actions(both, 0), { ...none, add: true });
        assert.deepEqual(actions(both, 500), { ...none, edit: true });
        assert.deepEqual(repeaterActions('repeater', mode, false, both, 2), none);
        assert.deepEqual(repeaterActions('catalog', mode, true, both, 2), none);
    }
    for (const mode of ['value', 'card', 'label']) {
        assert.deepEqual(repeaterActions('repeater', mode, true, both, 2), none);
    }
});
