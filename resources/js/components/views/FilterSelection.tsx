import { ChevronsUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CatalogPicker } from '@/components/catalogs/CatalogPicker';
import { catalogIds } from '@/components/catalogs/catalog';
import { useTags } from '@/components/tags/tags';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { CollectionEntry, CollectionProperty } from './table/types';

export function FilterSelection({
    field,
    entries,
    value,
    change,
}: {
    field: CollectionProperty;
    entries?: CollectionEntry[];
    value: string;
    change: (next: string) => void;
}) {
    const { t } = useTranslation('collections');
    const store = useTags();
    if (field.type === 'catalog')
        return (
            <CatalogPicker multiple immediate catalog={field.catalog} value={value} onSave={(v) => change(v ?? '')} />
        );
    const choices = new Map<string, string>();
    if (field.type === 'tags') {
        for (const tag of store?.tags ?? []) {
            if (entries || tag.scope !== 'personal') choices.set(String(tag.id), tag.name);
        }
    } else if (field.type === 'relation') {
        for (const entry of entries ?? []) {
            for (const r of entry.outgoing_relations) {
                if (r.property_id === field.id && r.target_article)
                    choices.set(String(r.target_article_id), r.target_article.title || t('unnamed'));
            }
        }
        for (const target of field.filter_targets ?? []) choices.set(String(target.id), target.title || t('unnamed'));
    } else {
        for (const option of field.options) choices.set(String(option.id), option.label);
    }
    const ids = catalogIds(value);
    for (const id of ids) if (!choices.has(id)) choices.set(id, id);
    function toggle(id: string) {
        const next = ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
        change(next.length ? JSON.stringify(next) : '');
    }
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-label={t('filterValue')}
                        className="w-full min-w-0 justify-between px-2"
                    />
                }
            >
                <span className="truncate">
                    {ids.length ? ids.map((id) => choices.get(id)).join(', ') : t('chooseValue')}
                </span>
                <ChevronsUpDown />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 max-w-[90vw] p-0">
                <Command>
                    <CommandInput autoFocus placeholder={t('chooseValue')} />
                    <CommandList>
                        <CommandEmpty>{t('noFilterOptions')}</CommandEmpty>
                        {Array.from(choices, ([id, label]) => (
                            <CommandItem
                                key={id}
                                value={id}
                                keywords={[label]}
                                data-checked={ids.includes(id)}
                                onSelect={() => toggle(id)}
                            >
                                {label}
                            </CommandItem>
                        ))}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
