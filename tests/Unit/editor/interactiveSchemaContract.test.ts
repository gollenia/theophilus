import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { z } from 'zod';
import { interactiveSpecSchema } from '../../../resources/js/components/editor/interactive-schema.ts';

test('MCP catalog schema stays in sync with the interactive block schema', () => {
    const stored = JSON.parse(readFileSync(new URL('../../../app/Mcp/Support/interactive-schema-v1.json', import.meta.url), 'utf8'));
    const generated = z.toJSONSchema(interactiveSpecSchema, { io: 'input', target: 'draft-7', unrepresentable: 'any' });
    assert.deepEqual(stored, generated);
});
