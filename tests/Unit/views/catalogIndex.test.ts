import assert from 'node:assert/strict';
import test from 'node:test';
import {
    cacheKey,
    load,
    resolved,
    setCatalogUser,
    snapshot,
} from '../../../resources/js/components/catalogs/catalogIndex.ts';
import { catalogStorage } from '../../../resources/js/components/catalogs/catalogStorage.ts';

const catalog = {
    lookup: '/a/catalogs/food/lookup',
    code: 'food',
    name: 'Food',
    fields: [],
    provided: true,
    revision: 'one',
};
test('picker requests are shared only for the same workspace and version', async (t) => {
    const mock = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ revision: 'one', items: { egg: { name: 'Egg' } } }),
    );
    await Promise.all([load(catalog), load({ ...catalog })]);
    await load(catalog);
    assert.equal(mock.mock.callCount(), 1);
    assert.equal(resolved({ ...catalog }, snapshot()).items?.egg.name, 'Egg');
    const changed = { ...catalog, revision: 'two' };
    assert.equal(resolved(changed, snapshot()).items, undefined);
    assert.equal(resolved({ ...catalog, lookup: '/b/catalogs/food/lookup' }, snapshot()).items, undefined);
    await load({ ...catalog, lookup: undefined });
    assert.equal(mock.mock.callCount(), 1);
    mock.mock.mockImplementation(async () => Response.json({ revision: 'two', items: { egg: { name: 'Ei' } } }));
    await load(changed);
    assert.equal(resolved(changed, snapshot()).items?.egg.name, 'Ei');
});
test('failed lookups can retry and a newer revision never overwrites an old cache key', async (t) => {
    const old = { ...catalog, revision: 'before' };
    const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
    await load(old);
    assert.equal(resolved(old, snapshot()), old);
    mock.mock.mockImplementation(async () => Response.json({ revision: 'after', items: { egg: { name: 'Fresh' } } }));
    await load(old);
    assert.equal(resolved(old, snapshot()).items?.egg.name, 'Fresh');
    assert.equal(resolved({ ...old }, snapshot()).items, undefined);
    assert.equal(resolved({ ...old, revision: 'after' }, snapshot()).items?.egg.name, 'Fresh');
});

test('a persisted picker supplies the base for management details', async (t) => {
    setCatalogUser(7);
    const read = t.mock.method(catalogStorage, 'read', async () => ({
        revision: 'one',
        items: { egg: { code: 'egg', name: 'Egg' } },
    }));
    const write = t.mock.method(catalogStorage, 'write', async () => {});
    const mock = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({
            userId: 7,
            revision: 'one',
            details: [{ code: 'egg', names: { en: 'Egg' }, version: 'v' }],
        }),
    );
    await load(catalog);
    assert.equal(mock.mock.callCount(), 0);
    const result = await load(catalog, true);
    assert.equal(read.mock.calls[0].arguments[0], cacheKey(catalog));
    assert.equal(mock.mock.calls[0].arguments[0], `${catalog.lookup}?manage=1&base=one`);
    assert.equal(result?.managed?.[0].name, 'Egg');
    assert.equal(result?.managed?.[0].version, 'v');
    assert.equal(write.mock.callCount(), 1);
    await load({ ...catalog }, true);
    assert.equal(mock.mock.callCount(), 1);
});

test('both consumers reuse a complete persisted catalog without network access', async (t) => {
    setCatalogUser(8);
    const mock = t.mock.method(globalThis, 'fetch', async () => Response.error());
    const read = t.mock.method(catalogStorage, 'read', async () => ({ revision: 'one', managed: [], items: {} }));
    await Promise.all([load(catalog, true), load({ ...catalog })]);
    assert.equal(read.mock.callCount(), 1);
    assert.equal(mock.mock.callCount(), 0);
});

test('logout discards pending responses and separates users', async (t) => {
    setCatalogUser(8);
    const key = cacheKey(catalog);
    const clear = t.mock.method(catalogStorage, 'clear', async () => {});
    const write = t.mock.method(catalogStorage, 'write', async () => {});
    const next = { ...catalog, revision: 'new' };
    t.mock.method(globalThis, 'fetch', async () => {
        setCatalogUser(null);
        return Response.json({ userId: 8, revision: 'new', items: {} });
    });
    assert.equal(await load(next), undefined);
    assert.equal(clear.mock.callCount(), 1);
    assert.equal(write.mock.callCount(), 0);
    setCatalogUser(9);
    assert.notEqual(cacheKey(catalog), key);
    assert.equal(snapshot().size, 0);
});

test('denied browser storage falls back to one full management lookup', async (t) => {
    setCatalogUser(9);
    Object.defineProperty(globalThis, 'indexedDB', {
        configurable: true,
        get() {
            throw new Error('Denied');
        },
    });
    t.after(() => Reflect.deleteProperty(globalThis, 'indexedDB'));
    const mock = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({
            userId: 9,
            revision: 'one',
            managed: [{ code: 'egg', name: 'Egg', names: { en: 'Egg' }, version: 'v' }],
        }),
    );
    await load(catalog, true);
    assert.deepEqual((await load(catalog))?.items.egg, { code: 'egg', name: 'Egg' });
    assert.equal(mock.mock.callCount(), 1);
});
