import { Link } from '@inertiajs/react';
import { RefreshCw, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import { CatalogLabel, CatalogPicker } from '@/components/catalogs/CatalogPicker';
import { bindCatalogs, type Catalog, catalogIds } from '@/components/catalogs/catalog';
import { useCatalogIndex } from '@/components/catalogs/useCatalogIndex';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormatters } from '@/i18n';
import { show as article } from '@/routes/articles';
import { show as coverImage } from '@/routes/articles/cover-image';
import { available, inventory, type Matching, type Personal, preferences, rankMatches } from './matching';
import type { CollectionEntry } from './table/types';
export function MatchingResults({
    url,
    catalog: sourceCatalog,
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
    const needsIndex = [...ids].some((id) => !sourceCatalog.items?.[id]);
    const catalog = useCatalogIndex(sourceCatalog, needsIndex).catalog ?? sourceCatalog;
    function select(selected: Set<string>) {
        update({
            ...personal,
            added: [...selected].filter((id) => !stock.has(id) || personal.added.includes(id)),
            excluded: [...new Set([...stock, ...personal.excluded])].filter((id) => !selected.has(id)),
        });
    }
    const results = useMemo(
        () => rankMatches(entries, config.fields, ids, personal.maxMissing),
        [config.fields, entries, ids, personal.maxMissing],
    );
    const choices = {
        all: t('matchAll'),
        complete: t('matchComplete'),
        one: t('matchOneItem'),
        two: t('matchTwoItems'),
    };
    const choice = personal.maxMissing === null ? 'all' : (['complete', 'one', 'two'] as const)[personal.maxMissing];
    return (
        <Card className="@container min-w-0 gap-4 rounded-2xl border border-neutral-300 p-4 shadow-none ring-0 dark:border-neutral-700">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className="text-base font-semibold">{t('matchAvailable')}</h2>
                <div className="flex max-w-full items-center gap-1">
                    {config.source && (
                        <Button
                            size="icon-sm"
                            variant="ghost"
                            title={t('refresh')}
                            aria-label={t('refresh')}
                            disabled={status === 'loading'}
                            onClick={() => refresh((v) => v + 1)}
                        >
                            <RefreshCw />
                        </Button>
                    )}
                    {(personal.excluded.length > 0 || personal.added.length > 1) && (
                        <Button
                            size="icon-sm"
                            variant="ghost"
                            title={t('reset')}
                            aria-label={t('reset')}
                            onClick={() => update({ ...personal, added: [], excluded: [] })}
                        >
                            <RotateCcw />
                        </Button>
                    )}
                    <Select
                        items={choices}
                        value={choice}
                        onValueChange={(value) => {
                            if (value !== null)
                                update({
                                    ...personal,
                                    maxMissing:
                                        value === 'complete' ? 0 : value === 'one' ? 1 : value === 'two' ? 2 : null,
                                });
                        }}
                    >
                        <SelectTrigger
                            aria-label={t('matchThreshold')}
                            size="sm"
                            className="max-w-full border-0 bg-transparent text-muted-foreground shadow-none hover:bg-muted dark:bg-transparent"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(choices).map(([id, label]) => (
                                <SelectItem key={id} value={id}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            {status === 'loading' ? (
                <p role="status">{t('matchLoading')}</p>
            ) : (
                <div className="flex flex-wrap items-center gap-2">
                    {[...ids].map((id) => {
                        const item = catalog.items?.[id];
                        return (
                            <Button
                                key={id}
                                type="button"
                                variant="secondary"
                                className="h-auto min-h-11 max-w-full gap-2 rounded-full py-1.5 pr-3 pl-2 text-left text-base wrap-anywhere whitespace-normal"
                                aria-label={t('matchRemove', { name: item?.name ?? id })}
                                onClick={() => {
                                    const next = new Set(ids);
                                    next.delete(id);
                                    select(next);
                                }}
                            >
                                {item ? <CatalogLabel item={item} listRow /> : <span className="truncate">{id}</span>}
                                <X aria-hidden="true" className="size-3.5 text-muted-foreground" />
                            </Button>
                        );
                    })}
                    <CatalogPicker
                        catalog={catalog}
                        immediate
                        multiple
                        addLabel={t('add')}
                        value={ids.size ? JSON.stringify([...ids]) : null}
                        onSave={(value) => select(new Set(catalogIds(value)))}
                    />
                </div>
            )}
            {status === 'error' && (
                <p role="alert" className="text-destructive">
                    {t('matchError')}
                </p>
            )}
            {status !== 'loading' && (
                <div className="border-t border-neutral-300 pt-4 dark:border-neutral-700">
                    <p role="status" className="text-sm text-muted-foreground">
                        {results.length
                            ? t('matchResults', { count: results.length, amount: format.number(results.length) })
                            : ids.size
                              ? t('matchNone')
                              : t('matchStart')}
                    </p>
                    <div className="divide-y divide-neutral-300 dark:divide-neutral-700">
                        {results.map(({ entry, count, total, missing }) => (
                            <Link
                                className="group flex min-w-0 items-start gap-3 py-4 last:pb-0 focus-visible:outline-2 focus-visible:outline-ring"
                                key={entry.id}
                                href={article.url({ workspace, article: entry })}
                            >
                                {entry.cover_image_path && (
                                    <CoverFocalImage
                                        className="aspect-4/3 w-16 shrink-0 rounded-lg object-cover @sm:w-24 @sm:rounded-xl"
                                        focusX={entry.cover_focus_x}
                                        focusY={entry.cover_focus_y}
                                        src={coverImage.url(
                                            { workspace, article: entry },
                                            { query: { size: 'card', v: entry.updated_at ?? '' } },
                                        )}
                                        alt=""
                                        loading="lazy"
                                    />
                                )}
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-start justify-between gap-2 text-base font-semibold">
                                        <h3 className="min-w-0 wrap-anywhere group-hover:underline">
                                            {entry.title || t('unnamed')}
                                        </h3>
                                        <span className="shrink-0 tabular-nums">
                                            {format.percent(missing.length ? Math.min(count / total, 0.99) : 1)}
                                        </span>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        {t('matchCount', {
                                            available: format.number(count),
                                            total: format.number(total),
                                        })}
                                    </p>
                                    <Progress
                                        aria-hidden="true"
                                        value={count}
                                        max={total}
                                        className="[&>div]:h-1.5"
                                        indicatorClassName={
                                            missing.length
                                                ? 'bg-amber-500 dark:bg-amber-400'
                                                : 'bg-emerald-600 dark:bg-emerald-400'
                                        }
                                    />
                                    {missing.length > 0 && (
                                        <p className="wrap-anywhere text-sm text-muted-foreground">
                                            {t('matchMissing', {
                                                names: missing.map((id) => catalog.items?.[id]?.name ?? id).join(', '),
                                            })}
                                        </p>
                                    )}
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </Card>
    );
}
