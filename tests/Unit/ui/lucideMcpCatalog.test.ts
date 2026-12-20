import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { icons } from 'lucide-react';

test('MCP icon names match the Lucide icons available in the editor', () => {
    const names = JSON.parse(readFileSync(new URL('../../../app/Mcp/Support/lucide-icons.json', import.meta.url), 'utf8'));
    assert.deepEqual(names, Object.keys(icons).sort());
});
