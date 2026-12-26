import { Link } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogLabel, CatalogPicker } from '@/components/catalogs/CatalogPicker';
import { bindCatalogs, type Catalog, catalogIds } from '@/components/catalogs/catalog';
import { Button } from '@/components/ui/button';
import { LabeledSlider } from '@/components/ui/labeled-slider';
import { useFormatters } from '@/i18n';
import { show as article } from '@/routes/articles';
import { available, inventory, type Matching, type Personal, preferences, rankMatches } from './matching';
import type { CollectionEntry } from './table/types';
export function MatchingResults({
    url,
    catalog,
    config,
    entries,
    workspace,
    storageKey,
}: {
    url: string;
    catalog: Catalog;
    config: Matching;
    entries: CollectionEntry[];
    workspace: { slug: string };
    storageKey: string;
}) {
    const { t } = useTranslation('collections');
    const format = useFormatters();
    const [personal, set] = useState(() => preferences(storageKey));
    const [stock, load] = useState(new Set<string>());
    const [version, refresh] = useState(0);
    const [status, change] = useState(config.source ? 'loading' : 'ready');
    const stockUrl = config.source ? `${url}?refresh=${version}` : null;
    const configKey = JSON.stringify(config);
    useEffect(() => {
        if (!stockUrl) return;
        const controller = new AbortController();
        change('loading');
        fetch(stockUrl, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal })
            .then(async (r) => {
                if (!r.ok) throw Error();
                const snapshot = await r.json();
                if (controller.signal.aborted) return;
                if (JSON.stringify(snapshot.matching) !== configKey) throw Error();
                load(
                    inventory(
                        snapshot.entries,
                        bindCatalogs(snapshot.properties, snapshot.catalogs),
                        snapshot.matching,
                    ),
                );
                change('ready');
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    load(new Set());
                    change('error');
                }
            });
        return () => controller.abort();
    }, [stockUrl, configKey]);
    function update(next: Personal) {
        set(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
            /* Keep this visit usable. */
        }
    }
    const ids = useMemo(() => available(stock, personal), [stock, personal]);
    function select(value: string | null) {
        const selected = new Set(catalogIds(value));
        update({
            ...personal,
            added: [...selected].filter((id) => !stock.has(id) || personal.added.includes(id)),
            excluded: [...new Set([...stock, ...personal.excluded])].filter((id) => !selected.has(id)),
        });
    }
    const results = useMemo(
        () => rankMatches(entries, config.fields, ids, personal.minimum),
        [config.fields, entries, ids, personal.minimum],
    );
    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-0 flex-1 basis-64 space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between">
                        <span>
                            {t('matchStock')} · {format.number(ids.size)}
                        </span>
                        <div className="flex gap-1">
                            {config.source && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={status === 'loading'}
                                    onClick={() => refresh((v) => v + 1)}
                                >
                                    <RefreshCw />
                                    {t('refresh')}
                                </Button>
                            )}
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => update({ ...personal, added: [], excluded: [] })}
                            >
                                {t('reset')}
                            </Button>
                        </div>
                    </div>
                    {status === 'loading' ? (
                        <p role="status">{t('matchLoading')}</p>
                    ) : (
                        <CatalogPicker
                            catalog={catalog}
                            compact
                            multiple
                            value={ids.size ? JSON.stringify([...ids]) : null}
                            onSave={select}
                        />
                    )}
                </div>
                <div className="min-w-0 flex-1 basis-52 pb-3">
                    <LabeledSlider
                        label={t('matchMinimum', { value: format.percent(personal.minimum / 100) })}
                        min={0}
                        max={100}
                        value={personal.minimum}
                        onValueChange={(v) => update({ ...personal, minimum: Array.isArray(v) ? v[0] : v })}
                    />
                </div>
            </div>
            {status === 'error' && (
                <p role="alert" className="text-sm text-destructive">
                    {t('matchError')}
                </p>
            )}
            {status !== 'loading' && (
                <div className="divide-y divide-neutral-300 dark:divide-neutral-700">
                    {!results.length && (
                        <p className="py-8 text-center text-sm text-muted-foreground">
                            {ids.size ? t('matchNone') : t('matchStart')}
                        </p>
                    )}
                    {results.map(({ entry, count, total, missing }) => (
                        <Link
                            className="block space-y-2 rounded-sm px-2 py-3 hover:bg-muted/50"
                            key={entry.id}
                            href={article.url({ workspace, article: entry })}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <strong className="truncate text-sm">{entry.title || t('unnamed')}</strong>
                                <span className="shrink-0 text-sm tabular-nums">
                                    {format.number(count)}/{format.number(total)} ·{' '}
                                    {format.percent(Math.floor((count * 100) / total) / 100)}
                                </span>
                            </div>
                            {missing.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                    {t('matchMissing')}
                                    {missing.map((id) => (
                                        <span className="rounded-full bg-muted px-2 py-1" key={id}>
                                            {catalog.items?.[id] ? <CatalogLabel item={catalog.items[id]} /> : id}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
