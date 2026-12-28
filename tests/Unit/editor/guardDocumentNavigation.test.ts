import assert from 'node:assert/strict';
import { test } from 'node:test';
import { router } from '@inertiajs/react';
import { guardDocumentNavigation } from '../../../resources/js/components/editor/guard-document-navigation.ts';

test('unsaved document navigation cancels immediately and only resumes the approved request once', async () => {
    const location = new URL('https://example.test/articles/1');
    const events = new EventTarget();
    Object.assign(globalThis, { document: events, window: { location } });
    let question = Promise.withResolvers<boolean>();
    let prompts = 0;
    let before = 0;
    const stop = guardDocumentNavigation(
        () => true,
        () => {
            prompts++;
            return question.promise;
        },
    );
    const allowed: string[] = [];
    const intercept = router.on('before', (event) => {
        if (!event.defaultPrevented) {
            const { url, method, data } = event.detail.visit;
            allowed.push([method, url.pathname, JSON.stringify(data)].join(' '));
        }
        // Never send a network request.
        event.preventDefault();
    });
    try {
        router.get('/cancel');
        assert.equal(prompts, 1);
        assert.deepEqual(allowed, []);
        question.resolve(false);
        await question.promise;
        assert.deepEqual(allowed, []);

        question = Promise.withResolvers<boolean>();
        router.post(
            '/save',
            { value: 42 },
            {
                onBefore: () => {
                    before++;
                },
            },
        );
        router.get('/other');
        assert.equal(prompts, 2);
        assert.deepEqual(allowed, []);
        question.resolve(true);
        await question.promise;
        assert.deepEqual(allowed, ['post /save {"value":42}']);
        assert.equal(before, 1);
        assert.equal(prompts, 2);

        question = Promise.withResolvers<boolean>();
        router.get('/stale');
        stop();
        question.resolve(true);
        await question.promise;
        assert.equal(prompts, 3);
        assert.equal(allowed.length, 1);
    } finally {
        intercept();
        stop();
        Reflect.deleteProperty(globalThis, 'window');
        Reflect.deleteProperty(globalThis, 'document');
    }
});
