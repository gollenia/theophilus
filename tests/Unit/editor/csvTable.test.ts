import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TableCellHeaderPlugin, TableCellPlugin, TablePlugin, TableRowPlugin } from '@platejs/table/react';
import { createPlateEditor } from 'platejs/react';
import { decodeCsv, detectCsvDelimiter, parseCsv } from '../../../resources/js/components/editor/csv-table.ts';
import { replaceTableFromCsv } from '../../../resources/js/components/editor/import-csv-table.ts';

test('parses CSV with BOM, semicolons, quoted delimiters, line breaks and escaped quotes', () => {
    const source = '\uFEFFName;Beschreibung\r\nAnna;"Eine; Zeile\r\nund ""mehr"""\r\nMax;Ende\r\n';
    assert.equal(detectCsvDelimiter(source), ';');
    assert.deepEqual(parseCsv(source, ';'), [
        ['Name', 'Beschreibung'],
        ['Anna', 'Eine; Zeile\nund "mehr"'],
        ['Max', 'Ende'],
    ]);
});

test('detects commas and tabs, preserves empty cells, and rejects malformed CSV', () => {
    assert.equal(detectCsvDelimiter('A,B,C\n1,,3'), ',');
    assert.equal(detectCsvDelimiter('A\tB\n1\t2'), '\t');
    assert.deepEqual(parseCsv('A,B,C\n1,2\n3,4,5\n', ','), [
        ['A', 'B', 'C'],
        ['1', '2', ''],
        ['3', '4', '5'],
    ]);
    assert.deepEqual(parseCsv('A,B\n,', ','), [
        ['A', 'B'],
        ['', ''],
    ]);
    assert.throws(() => parseCsv('"nicht geschlossen', ','), /nicht geschlossen/);
    assert.throws(() => parseCsv('"wert"x,z', ','), /Unerwartetes Zeichen/);
    assert.throws(() => parseCsv('', ','), /leer/);
});

test('reads UTF-8, UTF-16 and common Windows CSV encoding', () => {
    assert.equal(decodeCsv(new TextEncoder().encode('Müller;Wert').buffer), 'Müller;Wert');
    assert.equal(decodeCsv(Uint8Array.from([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72]).buffer), 'Müller');
    assert.equal(decodeCsv(Uint8Array.from([0xff, 0xfe, 0x41, 0x00, 0x3b, 0x00, 0x42, 0x00]).buffer), 'A;B');
});

test('replaces only the selected table and restores it in one undo', () => {
    const editor = createPlateEditor({
        plugins: [TablePlugin, TableRowPlugin, TableCellPlugin, TableCellHeaderPlugin],
        value: [
            { type: 'p', children: [{ text: 'Davor' }] },
            {
                id: 'my-table',
                type: 'table',
                tableBorders: 'outer',
                colSizes: [100],
                children: [
                    { type: 'tr', children: [{ type: 'td', children: [{ type: 'p', children: [{ text: 'Alt' }] }] }] },
                ],
            },
            { type: 'p', children: [{ text: 'Danach' }] },
        ],
    });
    const previous = structuredClone(editor.children);
    const target = editor.children[1];
    const updated = replaceTableFromCsv(
        editor,
        target,
        [
            ['Name', 'Wert'],
            ['Anna', '42'],
        ],
        true,
    );
    assert.ok(updated);
    assert.equal(updated.id, 'my-table');
    assert.equal(updated.tableBorders, 'outer');
    assert.equal(updated.colSizes, undefined);
    assert.equal((updated.children[0] as { children: { type: string }[] }).children[0].type, 'th');
    const cells = updated.children.flatMap((row) => ('children' in row ? row.children : []));
    assert.ok(cells.every((cell) => 'id' in cell && typeof cell.id === 'string'));
    assert.equal(new Set(cells.map((cell) => ('id' in cell ? cell.id : undefined))).size, 4);
    assert.equal(editor.api.string([1, 1, 0]), 'Anna');
    assert.equal(editor.api.string([0]), 'Davor');
    editor.tf.undo();
    assert.deepEqual(editor.children, previous);
});
