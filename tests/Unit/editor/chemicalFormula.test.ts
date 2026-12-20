import assert from 'node:assert/strict';
import { test } from 'node:test';
import katex from 'katex';
import 'katex/contrib/mhchem';

test('KaTeX renders chemical formulas and units with mhchem', () => {
    const formula = katex.renderToString(String.raw`\ce{2H2 + O2 -> 2H2O}`, { throwOnError: true, trust: false });
    const unit = katex.renderToString(String.raw`\pu{25 kJ/mol}`, { throwOnError: true, trust: false });
    assert.match(formula, /katex/);
    assert.match(unit, /katex/);
});
