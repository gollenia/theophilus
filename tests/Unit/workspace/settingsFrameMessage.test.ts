import assert from 'node:assert/strict';
import test from 'node:test';
import { readSettingsFrameMessage } from '../../../resources/js/components/workspace/settingsFrameMessage.ts';

test('settings messages must come from the settings frame at the same origin', () => {
    const frame = {};
    const event = { origin: 'https://app.example', source: frame, data: { type: 'theophilus:settings-close' } };
    assert.equal(readSettingsFrameMessage(event, 'https://app.example', frame), 'theophilus:settings-close');
    assert.equal(
        readSettingsFrameMessage(
            { ...event, data: { type: 'theophilus:settings-calendar-updated' } },
            'https://app.example',
            frame,
        ),
        'theophilus:settings-calendar-updated',
    );
    assert.equal(
        readSettingsFrameMessage({ ...event, origin: 'https://other.example' }, 'https://app.example', frame),
        null,
    );
    assert.equal(readSettingsFrameMessage({ ...event, source: {} }, 'https://app.example', frame), null);
    assert.equal(readSettingsFrameMessage({ ...event, data: { type: 'unknown' } }, 'https://app.example', frame), null);
    assert.equal(readSettingsFrameMessage(event, 'https://app.example', null), null);
});
