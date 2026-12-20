import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initializeTheme, isDarkMode, setDarkMode, subscribeToThemeChanges } from '../../../resources/js/lib/theme.ts';

test('follows the system on startup and system changes, while manual changes last until the next change or reload', () => {
    const classes = new Set<string>();
    const media = new EventTarget() as EventTarget & { matches: boolean };
    media.matches = false;
    const windowEvents = new EventTarget();
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: Object.assign(windowEvents, { matchMedia: () => media }),
    });
    Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: {
            documentElement: {
                classList: {
                    contains: (name: string) => classes.has(name),
                    toggle: (name: string, enabled: boolean) => (enabled ? classes.add(name) : classes.delete(name)),
                },
            },
        },
    });

    const notifications: boolean[] = [];
    const unsubscribe = subscribeToThemeChanges(() => notifications.push(isDarkMode()));
    const stop = initializeTheme();
    assert.equal(isDarkMode(), false);
    setDarkMode(true);
    assert.equal(isDarkMode(), true);
    media.matches = true;
    media.dispatchEvent(new Event('change'));
    setDarkMode(false);
    assert.equal(isDarkMode(), false);
    media.matches = false;
    media.dispatchEvent(new Event('change'));
    assert.equal(isDarkMode(), false);
    setDarkMode(true);
    stop();
    const stopAfterReload = initializeTheme();
    assert.equal(isDarkMode(), false);
    assert.deepEqual(notifications, [false, true, true, false, false, true, false]);
    stopAfterReload();
    unsubscribe();
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
});
