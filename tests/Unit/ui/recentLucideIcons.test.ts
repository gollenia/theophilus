import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    readRecentLucideIcons,
    rememberLucideIcon,
} from '../../../resources/js/components/iconSelector/recent-lucide-icons.ts';

test('remembers icon and color combinations in most recently used order', () => {
    let value = '[]';
    const storage = {
        getItem: () => value,
        setItem: (_key: string, next: string) => {
            value = next;
        },
    };

    rememberLucideIcon(storage, { name: 'BookOpen', color: 'red' });
    rememberLucideIcon(storage, { name: 'Star', color: null });
    rememberLucideIcon(storage, { name: 'BookOpen', color: 'blue' });
    rememberLucideIcon(storage, { name: 'BookOpen', color: 'red' });

    assert.deepEqual(readRecentLucideIcons(storage), [
        { name: 'BookOpen', color: 'red' },
        { name: 'BookOpen', color: 'blue' },
        { name: 'Star', color: null },
    ]);
});

test('ignores corrupt storage and keeps selection usable when saving fails', () => {
    const storage = {
        getItem: () => '{',
        setItem: () => {
            throw new Error('Unavailable');
        },
    };

    assert.deepEqual(readRecentLucideIcons(storage), []);
    assert.deepEqual(rememberLucideIcon(storage, { name: 'Star', color: null }), [{ name: 'Star', color: null }]);
});
