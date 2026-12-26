import { router } from '@inertiajs/react';
import { ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CollectionFilterPopover } from './CollectionFilterPopover';
import { emptyCollectionFilters } from './collectionFilters';
import { catalogFields, type Matching, type MatchingView, type Path, samePath } from './matching';
import { jsonRequest } from './table/propertyValueApi';
import type { CollectionProperty } from './table/types';

function Fields({
    properties,
    catalog,
    selected,
    change,
}: {
    properties: CollectionProperty[];
    catalog: string;
    selected: Path[];
    change: (fields: Path[], catalog: string) => void;
}) {
    const { t } = useTranslation('collections');
    const [search, setSearch] = useState('');
    const fields = catalogFields(properties).filter((f) => !catalog || f.catalog === catalog);
    return (
        <div className="space-y-2">
            {fields.length > 5 && (
                <Input
                    placeholder={t('selectProperty')}
                    aria-label={t('selectProperty')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            )}
            {!fields.length && <p className="text-muted-foreground">{t('matchNoFields')}</p>}
            <div className="max-h-60 space-y-2 overflow-auto p-1">
                {fields
                    .filter(
                        (f) => fields.length <= 5 || f.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
                    )
                    .map((f) => (
                        <Label key={JSON.stringify(f.path)}>
                            <Checkbox
                                checked={selected.some((p) => samePath(p, f.path))}
                                onCheckedChange={(v) =>
                                    change(
                                        v ? [...selected, f.path] : selected.filter((p) => !samePath(p, f.path)),
                                        f.catalog,
                                    )
                                }
                            />
                            {f.label}
                        </Label>
                    ))}
            </div>
        </div>
    );
}
const initial: Matching = { catalog: '', fields: [], source: null, stock: [], filters: emptyCollectionFilters };
export function MatchingInspector({
    data,
    properties,
    url,
}: {
    data: MatchingView;
    properties: CollectionProperty[];
    url: string;
}) {
    const { t } = useTranslation('collections');
    const [draft, set] = useState(data.view.settings?.matching ?? initial);
    const [schema, load] = useState<CollectionProperty[]>([]);
    const [error, fail] = useState(false);
    const [saving, save] = useState(false);
    const source = draft.source;
    useEffect(() => {
        load([]);
        fail(false);
        if (!source) return;
        const controller = new AbortController();
        fetch(`${url}?source=${source}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
            .then(async (r) => {
                if (!r.ok) throw Error();
                const result = await r.json();
                if (!controller.signal.aborted) load(result.properties);
            })
            .catch(() => {
                if (!controller.signal.aborted) fail(true);
            });
        return () => controller.abort();
    }, [source, url]);
    async function submit() {
        save(true);
        fail(false);
        try {
            await jsonRequest(url, draft);
            router.reload({ only: ['matchingView'], onFinish: () => save(false) });
        } catch {
            fail(true);
            save(false);
        }
    }
    return (
        <InspectorSection title={t('matching')} icon={<ListChecks />}>
            <div className="space-y-3 text-sm">
                <strong>{t('matchRequired')}</strong>
                <Fields
                    properties={properties}
                    catalog={draft.catalog}
                    selected={draft.fields}
                    change={(fields, catalog) => set(fields.length ? { ...draft, fields, catalog } : initial)}
                />
                <div className="space-y-2 border-t border-neutral-300 pt-3 dark:border-neutral-700">
                    <strong>{t('matchSource')}</strong>
                    <Select
                        disabled={!draft.catalog}
                        items={{
                            '0': t('matchManual'),
                            ...Object.fromEntries(data.sources.map((s) => [s.id, s.name])),
                        }}
                        value={String(source ?? 0)}
                        onValueChange={(v) =>
                            set({ ...draft, source: Number(v) || null, stock: [], filters: emptyCollectionFilters })
                        }
                    >
                        <SelectTrigger aria-label={t('matchSource')} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="0">{t('matchManual')}</SelectItem>
                            {data.sources.map((s) => (
                                <SelectItem key={s.id} value={String(s.id)}>
                                    {s.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {source !== null && schema.length > 0 && (
                        <>
                            <div className="flex items-center justify-between">
                                {t('matchStock')}
                                <CollectionFilterPopover
                                    properties={schema}
                                    filters={draft.filters}
                                    onChange={(filters) => set({ ...draft, filters })}
                                />
                            </div>
                            <Fields
                                properties={schema}
                                catalog={draft.catalog}
                                selected={draft.stock}
                                change={(stock) => set({ ...draft, stock })}
                            />
                        </>
                    )}
                </div>
                {error && <p role="alert">{t('matchError')}</p>}
                <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => set(initial)}>
                        {t('reset')}
                    </Button>
                    <Button
                        size="sm"
                        disabled={
                            saving || !draft.fields.length || (!!source && (!draft.stock.length || !schema.length))
                        }
                        onClick={submit}
                    >
                        {t('save')}
                    </Button>
                </div>
            </div>
        </InspectorSection>
    );
}
