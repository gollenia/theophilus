import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test, { after } from 'node:test';
import i18n from 'i18next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { pageSearchPaths } from '../../../resources/js/components/workspace/pageSearchPaths.ts';
import { settingsNavigationItems } from '../../../resources/js/components/workspace/settingsNavigationItems.ts';
import { initializeTranslations } from '../../../resources/js/i18n/bootstrap.ts';
import type { Localization } from '../../../resources/js/i18n/index.ts';

const server = await createServer({
    configFile: false,
    ssr: { noExternal: ['@platejs/math'] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
    resolve: { alias: { '@': new URL('../../../resources/js', import.meta.url).pathname } },
});
after(() => server.close());
const { resources } = await server.ssrLoadModule('/resources/js/i18n/resources.ts');
const { applyLocalization } = await server.ssrLoadModule('/resources/js/i18n/index.ts');

test('every shipped catalog is registered for the application', () => {
    const dir = new URL('../../../resources/js/locales/', import.meta.url);
    for (const locale of readdirSync(dir)) {
        const namespaces = readdirSync(new URL(locale, dir))
            .filter((file) => file.endsWith('.json'))
            .map((file) => file.slice(0, -5));
        assert.deepEqual(Object.keys(resources[locale as keyof typeof resources]).sort(), namespaces.sort(), locale);
    }
});

test('early dialogs, workspace paths and settings follow language changes in the same session', async (context) => {
    const { SidebarResizeHandle } = await server.ssrLoadModule(
        '/resources/js/components/workspace/SidebarResizeHandle.tsx',
    );
    const { SearchPreview } = await server.ssrLoadModule('/resources/js/components/workspace/SearchPreview.tsx');
    const { Spinner } = await server.ssrLoadModule('/resources/js/components/ui/spinner.tsx');
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, 'document', previous);
        else Reflect.deleteProperty(globalThis, 'document');
    });
    const documentElement = { lang: 'en' };
    Object.defineProperty(globalThis, 'document', { value: { documentElement }, configurable: true });
    initializeTranslations(resources);
    assert.equal(i18n.t('update.availableTitle'), 'Update available');

    const preferences: Localization = {
        locale: 'en',
        regional_format: 'de-AT',
        languages: ['de', 'en'],
        formats: ['de-AT', 'en-US'],
    };
    const tree = [
        {
            id: 1,
            resource_id: 10,
            type: 'article' as const,
            title: 'Büro & IT',
            children: [
                {
                    id: 2,
                    resource_id: 20,
                    type: 'collection' as const,
                    title: '  ',
                    children: [{ id: 3, resource_id: 30, type: 'article' as const, title: 'Report', children: [] }],
                },
            ],
        },
    ];
    const path = () => pageSearchPaths(tree, i18n.t('navigation:unnamed')).get(30);
    const title = 'Büro & IT <2026>';
    for (const locale of ['de', 'en'] as const) {
        applyLocalization({ ...preferences, locale });
        assert.equal(documentElement.lang, locale);
        const german = locale === 'de';
        assert.match(
            renderToStaticMarkup(createElement(Spinner)),
            german ? /aria-label="Wird geladen/ : /aria-label="Loading/,
        );
        assert.match(
            renderToStaticMarkup(createElement(SidebarResizeHandle, { width: 250, onWidthChange() {} })),
            german ? /aria-label="Breite der Seitenleiste ändern"/ : /aria-label="Resize sidebar"/,
        );
        assert.match(
            renderToStaticMarkup(createElement(SearchPreview)),
            german ? /Wähle ein Suchergebnis/ : /Select a search result/,
        );
        assert.equal(path(), locale === 'de' ? 'Büro & IT / Unbenannt' : 'Büro & IT / Unnamed');
        assert.equal(
            i18n.t('workspace:tree.moveTitle', { title }),
            locale === 'de' ? '„Büro & IT <2026>“ verschieben' : 'Move “Büro & IT <2026>”',
        );
        assert.equal(
            i18n.t('navigation:sidebar.unread', { count: 3 }),
            locale === 'de' ? 'Posteingang, 3 ungelesen' : 'Inbox, 3 unread',
        );
        assert.equal(i18n.t('settings:users.title'), locale === 'de' ? 'Benutzerverwaltung' : 'User management');
        for (const group of settingsNavigationItems(true)) {
            for (const item of group.items) {
                assert.equal(i18n.t(item.labelKey, { ns: 'settings', returnDetails: true }).usedLng, locale);
            }
        }
    }
    applyLocalization({ ...preferences, regional_format: 'en-US' });
    assert.equal(i18n.t('workspace:search.days', { count: 1 }), '1 day');
    assert.equal(i18n.t('workspace:search.days', { count: 7 }), '7 days');
});

test('block menus keep stable values and bilingual search terms across languages and idea restrictions', async () => {
    const { blockMenu } = await server.ssrLoadModule('/resources/js/components/editor/block-menu.ts');
    const translations = i18n.createInstance();
    await translations.init({ resources, lng: 'de' });
    const menu = (locale: string, ideas = false) =>
        blockMenu({}, { ideas }, translations.getFixedT(locale, 'editor')).flatMap(
            (group: { items: { value: string; label: string; keywords: string[] }[] }) => group.items,
        ) as { value: string; label: string; keywords: string[] }[];
    const de = menu('de');
    const en = menu('en');
    assert.deepEqual(
        de.map((item) => item.value),
        en.map((item) => item.value),
    );
    const heading = de.find((item) => item.label === 'Überschrift 1');
    assert.ok(heading);
    assert.equal(en.find((item) => item.value === heading.value)?.label, 'Heading 1');
    assert.ok(heading.keywords.includes('Heading 1'));
    assert.ok(menu('en', true).some((item) => item.value === 'audio'));
    assert.ok(menu('en', true).length < en.length);
});

test('dashboard previews and chart examples switch languages while saved chart labels stay intact', async () => {
    const { getManualChartData, manualChartData } = await server.ssrLoadModule(
        '/resources/js/components/editor/chart-block-data.ts',
    );
    const { widgetCatalog } = await server.ssrLoadModule('/resources/js/components/dashboard/widgets/catalog.ts');
    const translations = i18n.createInstance();
    await translations.init({ resources, lng: 'de' });
    const t = translations.getFixedT(null, 'dashboard');
    const catalog = () =>
        widgetCatalog(translations.getFixedT(null, 'planning'), translations.getFixedT(null, 'collections'), t);
    const original = getManualChartData(undefined, t);
    assert.equal(original.rows[0].name, 'Beispiel A');
    assert.equal(original.columns[0].label, 'Wert');
    assert.equal(catalog().bible.label, 'Bibelstelle');
    await translations.changeLanguage('en');
    const sample = getManualChartData(null, t);
    const chart = manualChartData(sample, { series: [] }, resources.en.dashboard);
    assert.deepEqual(chart.data, [
        { name: 'Example A', series0: 12 },
        { name: 'Example B', series0: 20 },
    ]);
    assert.equal(chart.settings.series[0].label, 'Value');
    assert.equal(getManualChartData(original, t), original);
    assert.equal(original.rows[0].name, 'Beispiel A');
    assert.equal(catalog().bible.label, 'Bible passage');
    assert.match(renderToStaticMarkup(catalog().chart.preview), /Entries per month/);
});

test('tag scopes, idea screens and library counts follow language changes', async () => {
    const translations = i18n.createInstance();
    await translations.init({ resources, lng: 'en' });
    const library = translations.getFixedT(null, 'library');
    const common = translations.getFixedT(null, 'common');
    assert.equal(common('workspace.personal'), 'Personal');
    assert.equal(common('tags.new'), 'New tag');
    assert.equal(library('ideasHint'), 'Search ideas…');
    assert.equal(library('pickIdea'), 'Select an idea or create a new one.');
    assert.equal(library('documents', { count: 1 }), '1 document');
    assert.equal(library('usage', { count: 2 }), 'Used in 2 articles');
    assert.equal(library('personal_notification'), 'Personal notification');
    await translations.changeLanguage('de');
    assert.equal(common('workspace.personal'), 'Persönlich');
    assert.equal(common('tags.new'), 'Neuer Tag');
    assert.equal(library('ideas'), 'Ideen');
    assert.equal(library('usage', { count: 1 }), 'In 1 Artikel verwendet');
    assert.equal(library('documents', { count: 2 }), '2 Dokumente');
});
