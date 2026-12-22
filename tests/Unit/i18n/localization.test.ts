import assert from 'node:assert/strict';
import test from 'node:test';
import { createInstance } from 'i18next';
import { createFormatters } from '../../../resources/js/i18n/formatters.ts';
import { compareCatalogs, inspectCatalog } from '../../../scripts/i18n/catalog.mjs';
import { scan } from '../../../scripts/i18n/scan.mjs';

test('literal detection follows JSX and notifications without scanning technical props', () => {
    const source = `<><Button id="test" className="text-sm" aria-label="Save">Speichern</Button>
        <Input placeholder={active ? "Name" : t("name")} />
        <p>{failed && "Fehler"}</p><p>{t("common:save")}</p>
        <a href="/example" title="Link">{user.name}</a></>;
        toast.error(error.message ?? "Reload");
        window.confirm("Continue?");`;
    const keys = (value: string) => scan('view.tsx', value).map(({ key }) => key);
    assert.deepEqual(keys(source), [
        'Button.aria-label | Save',
        'Button | Speichern',
        'Input.placeholder | Name',
        'p | Fehler',
        'a.title | Link',
        'toast.error | Reload',
        'window.confirm | Continue?',
    ]);
    assert.deepEqual(keys(`\n${source}`), keys(source));
    assert.equal(keys(source + source).length, 14);
    assert.deepEqual(keys('// i18n-ignore-next-line: Product name\n<h1>Theophilus</h1>'), []);
    assert.equal(keys('// i18n-ignore-next-line:\n<h1>Theophilus</h1>').length, 1);
});

test('missing keys, incomplete plurals, empty strings and changed placeholders fail independently', () => {
    const de = inspectCatalog({ name: 'Hallo {{user}}' }, 'de');
    assert.doesNotThrow(() => compareCatalogs(de, inspectCatalog({ name: 'Hello {{user}}' }, 'en')));
    assert.throws(() => compareCatalogs(de, inspectCatalog({ name: 'Hello {{id}}' }, 'en')));
    assert.throws(() => compareCatalogs(de, inspectCatalog({ other: 'Hello' }, 'en')));
    assert.throws(() => inspectCatalog({ item_one: 'Item' }, 'en'));
    assert.throws(() => inspectCatalog({ name: ' ' }, 'en'));
});

test('regional settings control formats without shifting wall time', () => {
    const sample = new Date(2027, 0, 12, 14, 30);
    const at = createFormatters('de-AT');
    assert.match(at.dateTime(sample), /14:30/);
    assert.match(createFormatters('en-US').dateTime(sample), /2:30 PM/);
    assert.match(at.date(sample), /Jänner/);
    assert.match(createFormatters('de-DE').date(sample), /Januar/);
    assert.equal(at.time(sample), '14:30');
    assert.match(createFormatters('en-US').time(sample), /2:30/);
    assert.equal(at.decimal(12.345, 1), '12,3');
    assert.equal(createFormatters('en-US').percent(0.75), '75%');
    assert.match(createFormatters('en-US').shortDate(new Date(2026, 0, 15)), /Jan 15, 26/);
    assert.equal(createFormatters('en-US').number(1234.56), '1,234.56');
    assert.match(createFormatters('de-CH').number(1234.56), /^1['’]234[.]56$/);
    assert.equal(createFormatters('en-GB').relative(-1, 'day'), 'yesterday');
});

test('the fallback language supplies untranslated labels', async () => {
    const instance = createInstance();
    await instance.init({
        lng: 'en',
        fallbackLng: 'de',
        resources: { de: { translation: { test: 'Beispiel' } }, en: { translation: {} } },
    });
    assert.equal(instance.t('test'), 'Beispiel');
});

test('file and media sizes use the chosen regional format', () => {
    const at = createFormatters('de-AT');
    assert.equal(at.fileSize(null), '–');
    assert.equal(at.fileSize(0), '0 B');
    assert.equal(at.fileSize(1536), '1,5 KB');
    assert.equal(at.fileSize(1572864), '1,5 MB');
    assert.equal(createFormatters('en-US').fileSize(1572864), '1.5 MB');
});

test('technical tokens do not hide nearby UI copy or labels', () => {
    const source = `<><style>{'.title { display: block; }'}</style>
        <Kbd>Tab</Kbd><Kbd>Speichern</Kbd><span>&hellip;</span>
        <DropdownMenuShortcut>+Alt+⇧+D</DropdownMenuShortcut>
        <code>avg(a, b)</code><code>Beispiel</code><Chart ariaLabel="Neue Nutzer" />
        <p>Tab</p><span>10 km bis zum Ziel</span></>`;
    assert.deepEqual(
        scan('components/views/table/FormulaEditor.tsx', source).map(({ key }) => key),
        ['Kbd | Speichern', 'code | Beispiel', 'Chart.ariaLabel | Neue Nutzer', 'p | Tab', 'span | 10 km bis zum Ziel'],
    );
});
