import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSummarySaveQueue } from '../../../resources/js/components/article/summarySaveQueue.ts';

test('saves on request only when changed and serializes subsequent blurred values', async () => {
    const calls: string[] = [];
    const saved: Array<[string, string]> = [];
    let resolveFirst: (value: string) => void = () => {};
    const queue = createSummarySaveQueue({
        initial: 'Alt',
        save: (value) => {
            calls.push(value);
            return calls.length === 1
                ? new Promise<string>((resolve) => {
                      resolveFirst = resolve;
                  })
                : Promise.resolve(value);
        },
        onSaved: (value, submitted) => saved.push([value, submitted]),
        onError: () => assert.fail('Unexpected error'),
        onSaving: () => {},
    });
    await queue.submit(' Alt ');
    assert.deepEqual(calls, []);
    const first = queue.submit(' Erste ');
    await queue.submit('Zweite');
    assert.deepEqual(calls, ['Erste']);
    resolveFirst('Erste');
    await first;
    assert.deepEqual(calls, ['Erste', 'Zweite']);
    assert.deepEqual(saved, [
        ['Erste', ' Erste '],
        ['Zweite', 'Zweite'],
    ]);
});

test('retains the saved value after a failure so the next blur can retry', async () => {
    let attempts = 0;
    let errors = 0;
    const queue = createSummarySaveQueue({
        initial: '',
        save: async (value) => {
            attempts++;
            if (attempts === 1) throw new Error('offline');
            return value;
        },
        onSaved: () => {},
        onError: () => {
            errors++;
        },
        onSaving: () => {},
    });
    await queue.submit('Text');
    assert.equal(errors, 1);
    await queue.submit('Text');
    assert.equal(attempts, 2);
    await queue.submit('Text');
    assert.equal(attempts, 2);
});

test('attempts a newer blurred value even if an earlier request fails', async () => {
    let rejectFirst: (error: Error) => void = () => {};
    const calls: string[] = [];
    let errors = 0;
    const queue = createSummarySaveQueue({
        initial: 'Alt',
        save: (value) => {
            calls.push(value);
            return calls.length === 1
                ? new Promise<string>((_, reject) => {
                      rejectFirst = reject;
                  })
                : Promise.resolve(value);
        },
        onSaved: () => {},
        onError: () => {
            errors++;
        },
        onSaving: () => {},
    });
    const first = queue.submit('Erste');
    await queue.submit('   ');
    rejectFirst(new Error('offline'));
    await first;
    assert.deepEqual(calls, ['Erste', '']);
    assert.equal(errors, 0);
});
