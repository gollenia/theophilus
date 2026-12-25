import { usePage } from '@inertiajs/react';
import { ChevronsUpDown } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CollectionIcon } from '@/components/views/CollectionIcon';
import type { Catalog, CatalogItem, Catalogs } from './catalog';

export function CatalogSelect({ value, change }: { value?: string; change: (id: string) => void }) {
    const { t } = useTranslation('catalog');
    const { catalogs } = usePage<{ catalogs: Catalogs }>().props;
    return (
        <Select
            value={value || null}
            onValueChange={(id) => {
                if (id) change(id);
            }}
        >
            <SelectTrigger aria-label={t('catalog')} className="w-full">
                <SelectValue placeholder={t('choose')}>{value ? catalogs[value]?.name : t('choose')}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {Object.values(catalogs).map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                        {c.name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

export function CatalogIcon({ icon, large }: { icon?: string; large?: boolean }) {
    if (!icon) return null;
    return icon.startsWith('lucide:') ? (
        <CollectionIcon
            icon={icon.slice(7)}
            iconType="lucide"
            className={large ? 'size-8 shrink-0 text-muted-foreground' : undefined}
        />
    ) : (
        <span aria-hidden="true" className={large ? 'size-8 shrink-0 text-[32px] leading-none' : undefined}>
            {icon}
        </span>
    );
}
export function CatalogLabel({
    item,
    listRow = false,
    children,
}: {
    item?: CatalogItem;
    listRow?: boolean;
    children?: ReactNode;
}) {
    const { t } = useTranslation('catalog');
    if (!item) return null;
    const icon = item.image ? (
        <img
            className={listRow ? 'size-8 shrink-0 object-contain' : 'size-6 shrink-0 object-contain'}
            src={item.image}
            alt=""
            loading="lazy"
        />
    ) : (
        <CatalogIcon icon={item.icon} large={listRow} />
    );
    const deleted = item.deleted && <span className="text-xs text-muted-foreground">{t('deleted')}</span>;
    if (listRow)
        return (
            <span className="flex min-w-0 items-center gap-3">
                {icon}
                <span className="min-w-0">
                    <span className="block font-medium leading-snug">
                        {item.name} {deleted}
                    </span>
                    {children}
                </span>
            </span>
        );
    return (
        <span className="inline-flex min-w-0 max-w-full items-center gap-2 align-middle">
            {icon}
            <span className="truncate">{item.name}</span>
            {deleted}
        </span>
    );
}

export function CatalogPicker({
    catalog,
    value,
    onSave,
    onClose,
}: {
    catalog?: Catalog;
    value?: string | null;
    onSave: (v: string | null) => void;
    onClose?: () => void;
}) {
    const { t } = useTranslation('catalog');
    const [open, setOpen] = useState(!!onClose);
    const [search, query] = useState('');
    const [limit, setLimit] = useState(50);
    const selected = catalog?.items?.[value ?? ''];
    const matches = open
        ? Object.values(catalog?.items ?? {})
              .filter((i) => !i.deleted && matchesItem(i, search))
              .sort((a, b) => rank(a, search) - rank(b, search) || a.name.localeCompare(b.name))
        : [];
    function choose(id: string | null) {
        onSave(id);
        setOpen(false);
        onClose?.();
    }
    return (
        <Popover
            open={open}
            onOpenChange={(v) => {
                setOpen(v);
                if (!v) onClose?.();
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        role="combobox"
                        aria-expanded={open}
                        type="button"
                        variant="outline"
                        className="w-full justify-between px-2"
                        aria-label={catalog?.name ?? t('catalog')}
                    />
                }
            >
                {selected ? <CatalogLabel item={selected} /> : t('select')}
                <ChevronsUpDown />
            </PopoverTrigger>
            <PopoverContent className="w-80 max-w-[90vw] p-0" align="start" onKeyDown={(e) => e.stopPropagation()}>
                <Command shouldFilter={false}>
                    <CommandInput
                        autoFocus
                        placeholder={t('search')}
                        value={search}
                        onValueChange={(q) => {
                            query(q);
                            setLimit(50);
                        }}
                    />
                    <CommandList
                        onScroll={(e) => {
                            const el = e.currentTarget;
                            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 60) setLimit((l) => l + 50);
                        }}
                    >
                        <CommandEmpty>{t('empty')}</CommandEmpty>
                        {value && !search && (
                            <CommandItem value=":clear" onSelect={() => choose(null)}>
                                {t('clear')}
                            </CommandItem>
                        )}
                        {matches.slice(0, limit).map((i) => (
                            <CommandItem key={i.code} value={i.code} onSelect={() => choose(i.code)}>
                                <CatalogLabel item={i} />
                            </CommandItem>
                        ))}
                        {matches.length > limit && <p className="p-2 text-xs text-muted-foreground">{t('narrow')}</p>}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
function rank(item: CatalogItem, query: string) {
    const key = query.trim().toLocaleLowerCase();
    if (!key) return 0;
    const name = item.name.toLocaleLowerCase();
    if (name === key || item.code.toLocaleLowerCase() === key) return 0;
    if (name.startsWith(key) || item.code.toLocaleLowerCase().startsWith(key)) return 1;
    return 2;
}
export function matchesItem(item: CatalogItem, query: string) {
    return [item.code, item.name, item.search].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}
