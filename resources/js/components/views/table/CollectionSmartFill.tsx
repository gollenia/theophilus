import { router } from '@inertiajs/react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { csrfHeaders, jsonRequest } from '@/components/views/table/propertyValueApi';
import {
    SmartFillSuggestions,
    type SmartFillSuggestion as Suggestion,
} from '@/components/views/table/SmartFillSuggestions';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { update as updateCell } from '@/routes/collections/cells';
import { store as suggest } from '@/routes/collections/smart-fill';

type Props = {
    workspace: { slug: string };
    collection: { id: number };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
};
const supported = new Set(['text', 'number', 'date', 'select', 'status', 'multi_select']);

export function CollectionSmartFill({ workspace, collection, entries, properties }: Props) {
    const { t: tView } = useTranslation('collections');

    const available = properties.filter((property) => supported.has(property.type));
    const [open, setOpen] = useState(false);
    const [propertyId, setPropertyId] = useState('');
    const [selected, setSelected] = useState<number[]>([]);
    const [results, setResults] = useState<Suggestion[] | null>(null);
    const [approved, setApproved] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const property = available.find((item) => String(item.id) === propertyId);
    const eligible = useMemo(
        () =>
            entries.filter((entry) => {
                if (!property) return false;
                const value = entry.property_values.find((item) => item.property_id === property.id);
                return (
                    !value ||
                    (value.value_text === null &&
                        value.value_number === null &&
                        value.value_date === null &&
                        value.value_boolean === null &&
                        value.options.length === 0)
                );
            }),
        [entries, property],
    );
    function chooseProperty(value: string | null) {
        setPropertyId(value ?? '');
        setSelected([]);
        setResults(null);
        setApproved([]);
        setMessage('');
    }
    function changeSelection(id: number, checked: boolean) {
        setSelected((current) =>
            checked ? (current.length < 20 ? [...current, id] : current) : current.filter((value) => value !== id),
        );
    }
    async function generate() {
        if (!property || !selected.length) return;
        setBusy(true);
        setMessage('');
        try {
            const response = await fetch(suggest.url({ workspace, collection }), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({ property_id: property.id, article_ids: selected }),
            });
            if (!response.ok) {
                const result = await response.json().catch(() => null);
                throw new Error(result?.message ?? tView('suggestFailed'));
            }
            const data = (await response.json()) as { suggestions: Suggestion[]; skipped: number };
            setResults(data.suggestions);
            setApproved(data.suggestions.map((item) => item.article_id));
            setMessage(data.skipped ? tView('skipped', { count: data.skipped }) : '');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : tView('suggestFailed'));
        } finally {
            setBusy(false);
        }
    }
    async function apply() {
        if (!property || !results) return;
        setBusy(true);
        setMessage('');
        const chosen = results.filter((item) => approved.includes(item.article_id));
        const failed: Suggestion[] = [];
        for (const item of chosen) {
            try {
                await jsonRequest(updateCell.url({ workspace, collection, article: item.article_id, property }), {
                    revision: item.revision,
                    only_if_empty: true,
                    value: item.value,
                    option_id: property.type === 'select' || property.type === 'status' ? item.option_ids[0] : null,
                    option_ids: property.type === 'multi_select' ? item.option_ids : [],
                });
            } catch {
                failed.push(item);
            }
        }
        if (failed.length) {
            setResults(
                (current) =>
                    current?.filter((item) => !approved.includes(item.article_id) || failed.includes(item)) ?? [],
            );
            setApproved(failed.map((item) => item.article_id));
            setMessage(tView('partialSave', { saved: chosen.length - failed.length, failed: failed.length }));
            router.reload({ only: ['entries'] });
        } else {
            setOpen(false);
            setResults(null);
            setSelected([]);
            setApproved([]);
            router.reload({ only: ['entries'] });
        }
        setBusy(false);
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!busy) {
                    setOpen(value);
                    if (!value) {
                        setResults(null);
                        setMessage('');
                    }
                }
            }}
        >
            <DialogTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        title={tView('smartFill')}
                        aria-label={tView('smartFill')}
                        disabled={!available.length}
                    />
                }
            >
                <Sparkles />
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{tView('smartFill')}</DialogTitle>
                    <DialogDescription>{tView('smartHint')}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <label htmlFor="smart-property" className="mb-2 block text-sm font-medium">
                            {tView('property')}
                        </label>
                        <Select
                            value={propertyId || null}
                            items={Object.fromEntries(available.map((item) => [String(item.id), item.name]))}
                            onValueChange={chooseProperty}
                            disabled={busy || results !== null}
                        >
                            <SelectTrigger id="smart-property" className="w-full">
                                <SelectValue placeholder={tView('selectProperty')} />
                            </SelectTrigger>
                            <SelectContent>
                                {available.map((item) => (
                                    <SelectItem key={item.id} value={String(item.id)}>
                                        {item.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    {property && results === null && (
                        <>
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium">
                                    {tView('selectEntries')}{' '}
                                    <span className="text-muted-foreground">({selected.length}/20)</span>
                                </p>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={busy || !eligible.length}
                                    onClick={() => setSelected(eligible.slice(0, 20).map((item) => item.id))}
                                >
                                    {tView('firstTwenty')}
                                </Button>
                            </div>
                            <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-neutral-300 p-2 dark:border-neutral-700">
                                {eligible.length ? (
                                    eligible.map((entry) => (
                                        <label
                                            key={entry.id}
                                            htmlFor={`smart-entry-${entry.id}`}
                                            className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm hover:bg-muted"
                                        >
                                            <Checkbox
                                                id={`smart-entry-${entry.id}`}
                                                checked={selected.includes(entry.id)}
                                                disabled={
                                                    busy || (!selected.includes(entry.id) && selected.length >= 20)
                                                }
                                                onCheckedChange={(checked) => changeSelection(entry.id, checked)}
                                            />
                                            <span className="truncate">{entry.title || tView('unnamed')}</span>
                                        </label>
                                    ))
                                ) : (
                                    <p className="p-2 text-sm text-muted-foreground">{tView('noEmptyCells')}</p>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground">{tView('privacy')}</p>
                            <Button type="button" disabled={busy || !selected.length} onClick={() => void generate()}>
                                {busy && <LoaderCircle className="animate-spin" />}
                                {tView('suggest')}
                            </Button>
                        </>
                    )}
                    {results !== null && (
                        <>
                            <SmartFillSuggestions
                                results={results}
                                entries={entries}
                                property={property}
                                approved={approved}
                                busy={busy}
                                onChange={(id, checked) =>
                                    setApproved((current) =>
                                        checked ? [...current, id] : current.filter((value) => value !== id),
                                    )
                                }
                            />
                            <div className="flex gap-2">
                                <Button type="button" disabled={busy || !approved.length} onClick={() => void apply()}>
                                    {busy && <LoaderCircle className="animate-spin" />}
                                    {tView('accept', { count: approved.length })}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => {
                                        setResults(null);
                                        setMessage('');
                                    }}
                                >
                                    {tView('back')}
                                </Button>
                            </div>
                        </>
                    )}
                    {message && (
                        <p role="status" className="text-sm text-muted-foreground">
                            {message}
                        </p>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
