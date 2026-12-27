import { router } from '@inertiajs/react';
import { ListChecks, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { bindCatalogs } from '../catalogs/catalog';
import { CollectionFilterPopover } from './CollectionFilterPopover';
import { emptyCollectionFilters } from './collectionFilters';
import { automaticMatching, catalogFields, type Matching, type MatchingView, type Path, samePath } from './matching';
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
    config,
    properties,
    url,
}: {
    data: MatchingView;
    config?: Matching;
    properties: CollectionProperty[];
    url: string;
}) {
    const { t } = useTranslation('collections');
    const fields = catalogFields(properties);
    const automatic = automaticMatching(fields);
    const detected = fields[0];
    const parent = properties.find((p) => p.id === detected?.path.property_id);
    const nested = parent?.configuration?.fields?.find((f) => f.key === detected?.path.field);
    const detectedName = nested && nested.label === parent?.name ? nested.label : detected?.label;
    const [draft, set] = useState(config ?? initial);
    const changed = JSON.stringify(draft) !== JSON.stringify(config ?? initial);
    const [schema, load] = useState<CollectionProperty[]>([]);
    const [error, fail] = useState(false);
    const [saving, save] = useState(false);
    const sources = data.sources.filter((item) => item.catalogs.includes(draft.catalog));
    const unavailable = draft.source !== null && !sources.some((item) => item.id === draft.source);
    const source = unavailable ? null : draft.source;
    useEffect(() => {
        load([]);
        fail(false);
        if (!source) return;
        const controller = new AbortController();
        fetch(`${url}?source=${source}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
            .then(async (r) => {
                if (!r.ok) throw Error();
                const result = await r.json();
                if (controller.signal.aborted) return;
                const properties: CollectionProperty[] = result.properties;
                load(bindCatalogs(properties, result.catalogs));
                set((current) => {
                    if (current.source !== source || current.stock.length) return current;
                    const candidates = catalogFields(properties).filter((f) => f.catalog === current.catalog);
                    return candidates.length === 1 ? { ...current, stock: [candidates[0].path] } : current;
                });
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
        <div className="space-y-3">
            <InspectorSection title={t('matching')} icon={<ListChecks />}>
                {automatic &&
                draft.catalog === automatic.catalog &&
                draft.fields.length === 1 &&
                samePath(draft.fields[0], automatic.fields[0]) ? (
                    <p className="text-sm">{t('matchDetected', { name: detectedName })}</p>
                ) : (
                    <div className="space-y-3 text-sm">
                        <strong>{t('matchRequired')}</strong>
                        <Fields
                            properties={properties}
                            catalog={draft.catalog}
                            selected={draft.fields}
                            change={(fields, catalog) => set(fields.length ? { ...draft, fields, catalog } : initial)}
                        />
                    </div>
                )}
            </InspectorSection>
            {draft.catalog && (sources.length > 0 || unavailable) && (
                <InspectorSection title={t('matchAdvanced')} icon={<Settings2 />} defaultOpen={unavailable}>
                    <div className="space-y-2 text-sm">
                        <strong>{t('matchSource')}</strong>
                        <p className="text-xs text-muted-foreground">{t('matchSourceHint')}</p>
                        <Select
                            disabled={!draft.catalog}
                            items={{
                                '0': t('matchManual'),
                                ...Object.fromEntries(sources.map((s) => [s.id, s.name])),
                            }}
                            value={unavailable ? null : String(source ?? 0)}
                            onValueChange={(v) =>
                                set({ ...draft, source: Number(v) || null, stock: [], filters: emptyCollectionFilters })
                            }
                        >
                            <SelectTrigger aria-label={t('matchSource')} className="w-full">
                                <SelectValue placeholder={t('matchUnavailable')} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="0">{t('matchManual')}</SelectItem>
                                {sources.map((s) => (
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
                </InspectorSection>
            )}
            {error && <p role="alert">{t('matchError')}</p>}
            {changed && (
                <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => set(config ?? initial)}>
                        {t('reset')}
                    </Button>
                    <Button
                        size="sm"
                        disabled={
                            saving ||
                            unavailable ||
                            !draft.fields.length ||
                            (!!source && (!draft.stock.length || !schema.length))
                        }
                        onClick={submit}
                    >
                        {t('save')}
                    </Button>
                </div>
            )}
        </div>
    );
}
