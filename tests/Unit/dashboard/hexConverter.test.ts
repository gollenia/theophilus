import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertInteger } from '../../../resources/js/components/dashboard/widgets/hex_converter/hexConverter.ts';

test('converts hexadecimal and decimal integers in both directions', () => {
    assert.equal(convertInteger('ff', 'hex'), '255');
    assert.equal(convertInteger('0Xff', 'hex'), '255');
    assert.equal(convertInteger('255', 'decimal'), 'FF');
    assert.equal(convertInteger('-0xFF', 'hex'), '-255');
    assert.equal(convertInteger('-255', 'decimal'), '-FF');
    assert.equal(convertInteger('000', 'decimal'), '0');
    assert.equal(convertInteger('-0', 'hex'), '0');
});

test('converts integers beyond JavaScript number precision exactly', () => {
    assert.equal(convertInteger('FFFFFFFFFFFFFFFF', 'hex'), '18446744073709551615');
    assert.equal(convertInteger('18446744073709551615', 'decimal'), 'FFFFFFFFFFFFFFFF');
});

test('rejects incomplete or invalid numbers instead of producing stale results', () => {
    for (const value of ['', '-', '0x', 'GG', '1.2']) assert.equal(convertInteger(value, 'hex'), null);
    for (const value of ['', '-', '0x10', '1.2', '1e5', '12 3']) assert.equal(convertInteger(value, 'decimal'), null);
});
