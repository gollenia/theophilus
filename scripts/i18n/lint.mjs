import { readdirSync, readFileSync } from 'node:fs';
import { scan } from './scan.mjs';

const root = 'resources/js';
const baseline = new URL('./baseline.json', import.meta.url);
const current = {};
const locations = new Map();
for (const path of readdirSync(root, { recursive: true }).sort()) {
    if (!/\.(?:tsx|ts)$/.test(path) || /^(actions|routes|wayfinder)\//.test(path) || path.endsWith('.d.ts')) continue;
    const source = readFileSync(`${root}/${path}`, 'utf8');
    for (const { key, line } of scan(path, source)) {
        current[path] ??= {};
        const entries = current[path];
        entries[key] = (entries[key] ?? 0) + 1;
        locations.set(`${path}:${key}`, line);
    }
}
if (process.argv.includes('--report')) {
    console.log(JSON.stringify(current, null, 2));
} else {
    const expected = JSON.parse(readFileSync(baseline, 'utf8'));
    for (const path of new Set([...Object.keys(current), ...Object.keys(expected)])) {
        const before = expected[path] ?? {};
        const after = current[path] ?? {};
        for (const key of new Set([...Object.keys(after), ...Object.keys(before)])) {
            const diff = (after[key] ?? 0) - (before[key] ?? 0);
            if (!diff) continue;
            const line = locations.get(`${path}:${key}`);
            console.error(
                `${root}/${path}${line ? `:${line}` : ''}`,
                diff > 0 ? 'New UI literal' : 'Remove stale baseline entry',
                key,
                `(${Math.abs(diff)})`,
            );
            process.exitCode = 1;
        }
    }
}
