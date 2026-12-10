import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const output = 'dist/landing';

test('standalone landing page includes its styles and loads configuration at runtime', () => {
    const html = readFileSync(join(output, 'index.html'), 'utf8');
    assert.match(html, /src="\/runtime-config\.js"/);
    assert.match(html, /id="landing-root"/);
    const assets = readdirSync(join(output, 'assets'));
    const cssFile = assets.find((name) => name.endsWith('.css'));
    const jsFile = assets.find((name) => name.endsWith('.js'));
    assert.ok(cssFile);
    assert.ok(jsFile);
    const css = readFileSync(join(output, 'assets', cssFile), 'utf8');
    const js = readFileSync(join(output, 'assets', jsFile), 'utf8');
    assert.ok(css.includes('#7046e8'));
    assert.ok(css.includes('#fbfaff'));
    assert.ok(js.includes('THEOPHILUS_APP_URL'));
    assert.ok(!js.includes('landing-test.invalid'));
});
