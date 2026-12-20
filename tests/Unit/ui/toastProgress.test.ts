import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { toast } from 'sonner';
import { completeProgressToast, progressToast } from '../../../resources/js/components/ui/toast-progress.ts';

function findToast(id: string | number) {
    const result = toast.getToasts().find((entry) => entry.id === id);
    assert.ok(result && 'type' in result);
    return result;
}

test('progress toast updates one notification with accessible real progress and an action', () => {
    let called = false;
    const id = progressToast({
        title: 'Datei hochladen',
        progress: 10,
        action: {
            label: 'Abbrechen',
            onClick: () => {
                called = true;
            },
        },
    });
    const sameId = progressToast({ id, title: 'Datei hochladen', progress: 150, description: 'Bericht.pdf' });
    assert.equal(sameId, id);
    const current = findToast(id);
    assert.equal(current.duration, Infinity);
    assert.ok(current.action && typeof current.action === 'object' && 'onClick' in current.action);
    const markup = renderToStaticMarkup(current.description as React.ReactElement);
    assert.match(markup, /aria-label="Datei hochladen"/);
    assert.match(markup, /value="100"/);
    assert.match(markup, /Bericht.pdf/);
    assert.equal(called, false);
});

test('indeterminate progress has no value and completion replaces progress state', () => {
    const id = progressToast({ title: 'Verarbeiten', progress: null });
    assert.doesNotMatch(renderToStaticMarkup(findToast(id).description as React.ReactElement), / value=/);
    completeProgressToast(id, 'Fertig', { description: 'Gespeichert', variant: 'success' });
    const completed = findToast(id);
    assert.equal(completed.type, 'success');
    assert.equal(completed.title, 'Fertig');
    assert.equal(completed.description, 'Gespeichert');
    assert.equal(completed.duration, 4000);
});
