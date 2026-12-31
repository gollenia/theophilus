import { usePage } from '@inertiajs/react';
import { ChevronsUpDown, Plus, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CollectionIcon } from '@/components/views/CollectionIcon';
import type { Catalog, CatalogItem, Catalogs } from './catalog';
import { catalogIds } from './catalog';
import { searchCatalogItems } from './catalogSearch';
import { useCatalogIndex } from './useCatalogIndex';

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

export function CatalogSelection({
    catalog,
    value,
    multiple,
}: {
    catalog?: Catalog;
    value?: string | null;
    multiple?: boolean;
}) {
    if (!multiple) return <CatalogLabel item={catalog?.items?.[value ?? '']} />;
    return (
        <span className="flex min-w-0 flex-wrap gap-1">
            {catalogIds(value).map((id) => (
                <Badge key={id} variant="secondary" className="max-w-full rounded-full">
                    {catalog?.items?.[id] ? <CatalogLabel item={catalog.items[id]} /> : id}
                </Badge>
            ))}
        </span>
    );
}

export function CatalogPicker({
    multiple = false,
    addLabel,
    immediate = false,
    catalog: source,
    value,
    onSave,
    onClose,
}: {
    multiple?: boolean;
    addLabel?: string;
    immediate?: boolean;
    catalog?: Catalog;
    value?: string | null;
    onSave: (v: string | null) => void;
    onClose?: () => void;
}) {
    const { t, i18n } = useTranslation('catalog');
    const [open, setOpen] = useState(!!onClose);
    const missingSelection = !!source?.lookup && catalogIds(value).some((id) => !source?.items?.[id]);
    const { catalog, waiting, failed } = useCatalogIndex(source, open, missingSelection);
    const [search, query] = useState('');
    const [limit, setLimit] = useState(50);
    const [ids, setIds] = useState(() => catalogIds(value));
    function encode(next: string[]) {
        return next.length > 1 ? JSON.stringify(next) : (next[0] ?? null);
    }
    function changeSelection(next: string[]) {
        setIds(next);
        if (immediate) {
            onSave(encode(next));
            query('');
            setLimit(50);
        }
    }
    function toggle(id: string) {
        changeSelection(ids.includes(id) ? ids.filter((code) => code !== id) : [...ids, id]);
    }
    const selected = catalog?.items?.[value ?? ''];
    const matches =
        open && !waiting
            ? searchCatalogItems(
                  Object.values(catalog?.items ?? {}).filter((item) => !item.deleted && !item.disabled),
                  search,
                  i18n.language,
              )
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
                if (v && multiple) setIds(catalogIds(value));
                if (v && immediate) query('');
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
                        className={
                            addLabel
                                ? 'h-11 rounded-full px-3 shadow-none'
                                : 'h-auto min-h-9 w-full min-w-0 justify-between px-2'
                        }
                        aria-label={addLabel ?? catalog?.name ?? t('catalog')}
                    />
                }
            >
                {addLabel ? (
                    <>
                        <Plus aria-hidden="true" />
                        {addLabel}
                    </>
                ) : (
                    <>
                        {value && multiple ? (
                            <CatalogSelection catalog={catalog} value={value} multiple />
                        ) : selected ? (
                            <CatalogLabel item={selected} />
                        ) : (
                            t('select')
                        )}
                        <ChevronsUpDown />
                    </>
                )}
            </PopoverTrigger>
            <PopoverContent className="w-80 max-w-[90vw] p-0" align="start" onKeyDown={(e) => e.stopPropagation()}>
                {multiple && !addLabel && ids.length > 0 && (
                    <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto p-2">
                        {ids.map((id) => (
                            <Button
                                key={id}
                                type="button"
                                className="max-w-full rounded-full"
                                size="xs"
                                variant="secondary"
                                onClick={() => toggle(id)}
                            >
                                {catalog?.items?.[id] ? <CatalogLabel item={catalog.items[id]} /> : id}
                                <X aria-hidden="true" />
                            </Button>
                        ))}
                    </div>
                )}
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
                        {waiting ? (
                            <p role="status" className="p-3 text-sm text-muted-foreground">
                                {t(failed ? 'lookupFailed' : 'loading')}
                            </p>
                        ) : (
                            <CommandEmpty>{t('empty')}</CommandEmpty>
                        )}
                        {!multiple && value && !search && (
                            <CommandItem value=":clear" onSelect={() => choose(null)}>
                                {t('clear')}
                            </CommandItem>
                        )}
                        {matches.slice(0, limit).map((i) => (
                            <CommandItem
                                key={i.code}
                                value={i.code}
                                onSelect={() => (multiple ? toggle(i.code) : choose(i.code))}
                                data-checked={multiple && ids.includes(i.code)}
                            >
                                <CatalogLabel item={i} />
                            </CommandItem>
                        ))}
                        {matches.length > limit && <p className="p-2 text-xs text-muted-foreground">{t('narrow')}</p>}
                    </CommandList>
                </Command>
                {multiple && (
                    <div className="flex justify-between gap-2 border-t border-neutral-300 p-2 dark:border-neutral-700">
                        <Button type="button" variant="ghost" size="sm" onClick={() => changeSelection([])}>
                            {t('clear')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => (immediate ? setOpen(false) : choose(encode(ids)))}
                        >
                            {immediate ? t('done') : t('save')}
                        </Button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
