import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { SettingsRequestError, settingsRequest } from '../../../resources/js/components/workspace/settings-request.ts';

const originalFetch = globalThis.fetch;
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');

afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else Reflect.deleteProperty(globalThis, 'document');
});

test('sends authenticated settings changes without navigating the page', async () => {
    Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: { querySelector: () => ({ content: 'csrf-token' }) },
    });
    let captured: RequestInit | undefined;
    globalThis.fetch = async (_url, init) => {
        captured = init;
        return { ok: true, url: 'https://example.test/profile' } as Response;
    };

    await settingsRequest('/profile/passkeys/1/name', 'PATCH', { name: 'Laptop' });

    assert.equal(captured?.method, 'PATCH');
    assert.equal((captured?.headers as Record<string, string> | undefined)?.['X-CSRF-TOKEN'], 'csrf-token');
    assert.equal(captured?.body, JSON.stringify({ name: 'Laptop' }));
});

test('returns validation errors and rejects redirects to login', async () => {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { querySelector: () => null } });
    globalThis.fetch = async () =>
        ({
            ok: false,
            status: 422,
            url: 'https://example.test/profile',
            json: async () => ({ errors: { name: ['Name ist erforderlich.'] } }),
        }) as Response;

    await assert.rejects(
        settingsRequest('/profile', 'PUT', {}),
        (error: unknown) => error instanceof SettingsRequestError && error.errors.name[0] === 'Name ist erforderlich.',
    );
    globalThis.fetch = async () => ({ ok: true, url: 'https://example.test/login' }) as Response;
    await assert.rejects(settingsRequest('/profile', 'DELETE'), SettingsRequestError);
});
