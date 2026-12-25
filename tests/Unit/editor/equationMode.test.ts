import assert from 'node:assert/strict';
import test from 'node:test';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { equationExpression, equationModes } from '../../../resources/js/components/editor/equation-mode.ts';
import { highlightSource } from '../../../resources/js/components/editor/source-highlight.ts';

test('legacy and manual LaTeX remain verbatim in math mode', () => {
    const texExpression = String.raw`x + \ce{H2O}`;
    for (const mode of [undefined, 'math', 'unknown'])
        assert.equal(equationExpression({ mode, texExpression }), texExpression);
});

test('only the rendered expression includes the mhchem wrapper', () => {
    const node = { texExpression: 'H2O', mode: 'chemistry' };
    assert.equal(equationExpression(node), String.raw`\ce{H2O}`);
    assert.equal(equationExpression({ mode: 'units', texExpression: '25 °C' }), String.raw`\pu{25 °C}`);
    assert.equal(node.texExpression, 'H2O');
    for (const [mode, syntax] of Object.entries(equationModes)) {
        assert.equal(equationExpression({ mode, texExpression: '' }), '');
        assert.doesNotThrow(() =>
            katex.renderToString(equationExpression({ mode, texExpression: syntax.placeholder }), {
                throwOnError: true,
                trust: false,
            }),
        );
    }
});

test('units highlight measurements, prefixes and powers', () => {
    assert.deepEqual(
        highlightSource('units', '-3.1e-2 kg/s^2').map((t) => [t.text, t.kind]),
        [
            ['-3.1e-2', 'number'],
            ['kg', 'unit'],
            ['/', 'symbol'],
            ['s', 'unit'],
            ['^', 'symbol'],
            ['2', 'number'],
        ],
    );
});

test('chemistry distinguishes element symbols, stoichiometry and reaction arrows', () => {
    assert.deepEqual(
        highlightSource('chemistry', '2 Na -> NaCl').map((t) => [t.text, t.kind]),
        [
            ['2', 'number'],
            ['Na', 'element'],
            ['->', 'symbol'],
            ['Na', 'element'],
            ['Cl', 'element'],
        ],
    );
});
