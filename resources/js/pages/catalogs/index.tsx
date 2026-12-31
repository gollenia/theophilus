import { Head, router, usePage } from '@inertiajs/react';
import { Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CatalogEditor, { type CatalogEdit } from '@/components/catalogs/CatalogEditor';
import { CatalogLabel } from '@/components/catalogs/CatalogPicker';
import { type Catalogs, catalogDisplayValue, type Field, type ManagedItem } from '@/components/catalogs/catalog';
import {
    catalogFilterValue,
    catalogProperties,
    filterCatalog,
    matchesCatalogValue,
    toggleCatalogFilter,
} from '@/components/catalogs/catalogFilters';
import { cacheKey, load } from '@/components/catalogs/catalogIndex';
import { searchCatalogItems } from '@/components/catalogs/catalogSearch';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { Spinner } from '@/components/ui/spinner';
import { CollectionFilterPopover } from '@/components/views/CollectionFilterPopover';
import { emptyCollectionFilters } from '@/components/views/collectionFilters';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { useFormatters } from '@/i18n';
import { index, save } from '@/routes/catalogs';

type Props = {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    catalogs: Catalogs;
    active: string;
};
export default function CatalogPage(props: Props) {
    const { workspace, workspaces, articles } = props;
    return (
        <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
            <Head title={props.catalogs[props.active].name} />
            <Manager key={`${props.workspace.id}/${props.active}`} {...props} />
        </WorkspaceShell>
    );
}

const emptyItems: ManagedItem[] = [];

function Manager({ catalogs, workspace, active }: Props) {
    const source = catalogs[active];
    const key = cacheKey(source);
    const [result, setResult] = useState<{ key: string; items?: ManagedItem[] }>();
    useEffect(() => {
        let cancelled = false;
        void load(source, true).then((index) => {
            if (cancelled) return;
            // Do not mix entry versions with an older schema or import token.
            setResult({ key, items: index?.revision === source.revision ? index?.managed : undefined });
        });
        return () => {
            cancelled = true;
        };
    }, [source, key]);
    const ready = result?.key === key;
    const items = (ready && result.items) || emptyItems;
    const { t: common } = useTranslation('common');
    const { t, i18n } = useTranslation('catalog');
    const format = useFormatters();
    const catalog = useMemo(
        () => ({
            ...catalogs[active],
            items: Object.fromEntries(items.map((item) => [item.code, item])),
        }),
        [catalogs, active, items],
    );
    const properties = useMemo(() => catalogProperties(catalog.fields, items), [catalog.fields, items]);
    const editable = workspace.role !== 'viewer';
    const [entryEdit, setEdit] = useState<CatalogEdit | null>(null);
    const { url } = usePage();
    const params = new URLSearchParams(url.split('?')[1]);
    const action = params.get('action');
    const edit: CatalogEdit | null =
        editable && params.get('catalog') === active && (action === 'settings' || action === 'import')
            ? { mode: action }
            : entryEdit;
    function closeEditor() {
        setEdit(null);
        if (action) {
            router.replace({
                url: index.url({ workspace }, { query: { catalog: active } }),
                preserveState: true,
                preserveScroll: true,
            });
        }
    }
    const [search, query] = useState('');
    const language = i18n.language.startsWith('de') ? 'de' : 'en';
    const { t: tc } = useTranslation('collections');
    const [disabledOnly, setDisabledOnly] = useState(false);
    const [filters, setFilters] = useState(emptyCollectionFilters);
    const [removing, setRemoving] = useState<ManagedItem | null>(null);
    function changeEntry(item: ManagedItem, action: 'toggle' | 'remove') {
        router.post(
            save.url({ workspace }),
            { code: active, version: item.version, [action]: item.code },
            {
                preserveScroll: true,
                onError: (errors) => {
                    toast.error(Object.values(errors).join(' '));
                },
            },
        );
    }
    function display(item: ManagedItem, field: Field) {
        const value = catalogDisplayValue(field, item.values[field.key], catalog.items);
        if (value == null || value === '') return '—';
        if (typeof value === 'boolean') return tc(value ? 'yes' : 'no');
        if (typeof value === 'number') return format.number(value);
        if (field.type === 'date') return format.numericDate(new Date(`${value}T12:00:00`));
        return value;
    }
    const columns = {
        gridTemplateColumns: ['minmax(13rem,2fr)', ...catalog.fields.map(() => 'minmax(9rem,1fr)')].join(' '),
    };
    const [limit, setLimit] = useState(60);
    const rows = useMemo(
        () =>
            searchCatalogItems(
                filterCatalog(items, catalog.fields, filters, disabledOnly, properties),
                search,
                language,
            ),
        [search, items, catalog.fields, filters, disabledOnly, language, properties],
    );
    if (!ready || !result.items)
        return (
            <section className="mx-auto max-w-6xl px-5 py-8 sm:px-10">
                <h1 className="mb-4 text-2xl font-semibold">{source.name}</h1>
                {!ready ? (
                    <Spinner />
                ) : (
                    <div className="flex items-center gap-3" role="alert">
                        {t('loadError')}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.reload({ only: ['catalogs', 'active'] })}
                        >
                            {common('retry')}
                        </Button>
                    </div>
                )}
            </section>
        );
    return (
        <section className="@container mx-auto max-w-6xl px-5 py-8 sm:px-10">
            <div className="min-w-0 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                    <h1 className="mr-auto min-w-0 wrap-anywhere text-2xl font-semibold">
                        {catalog.name}{' '}
                        <span className="text-sm font-normal text-muted-foreground">{format.number(rows.length)}</span>
                    </h1>
                    {editable && !catalog.provided && (
                        <Button size="sm" onClick={() => setEdit({ mode: 'entry' })}>
                            <Plus />
                            {t('entry')}
                        </Button>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Input
                        className="min-w-36 flex-1"
                        type="search"
                        placeholder={t('search')}
                        aria-label={t('search')}
                        value={search}
                        onChange={(e) => {
                            query(e.target.value);
                            setLimit(60);
                        }}
                    />
                    <CollectionFilterPopover
                        properties={properties}
                        titleColumnName={t('name')}
                        filters={filters}
                        toggle={{ label: t('disabledOnly'), checked: disabledOnly, onChange: setDisabledOnly }}
                        onChange={(next) => {
                            setFilters(next);
                            setLimit(60);
                        }}
                    />
                </div>
                <div className="overflow-x-auto">
                    <div
                        className="grid min-w-full divide-y divide-neutral-300 border-y border-neutral-300 text-sm dark:divide-neutral-700 dark:border-neutral-700"
                        style={columns}
                    >
                        <div className="col-span-full grid grid-cols-subgrid bg-muted/40 py-2 text-xs font-medium text-muted-foreground">
                            <span className="px-2">{t('name')}</span>
                            {catalog.fields.map((field) => (
                                <span className="truncate px-2" title={field.label} key={field.key}>
                                    {field.label}
                                </span>
                            ))}
                        </div>
                        {rows.slice(0, limit).map((item) => {
                            const row = (
                                <div
                                    key={item.code}
                                    className="col-span-full grid grid-cols-subgrid items-center py-0.5 hover:bg-muted/50"
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={!editable}
                                        onClick={() => setEdit({ mode: 'edit', item })}
                                        className="min-w-0 justify-start gap-2 px-2 font-normal disabled:opacity-100"
                                        title={item.name}
                                    >
                                        <CatalogLabel item={item} />
                                        {item.disabled && (
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                {t('disabled')}
                                            </span>
                                        )}
                                    </Button>
                                    {catalog.fields.map((field, index) => {
                                        const value = catalogFilterValue(item, field);
                                        const text = display(item, field);
                                        if (value === null)
                                            return (
                                                <span key={field.key} className="px-2">
                                                    {text}
                                                </span>
                                            );
                                        const propertyId = index + 1;
                                        const pressed = filters.rules.some((rule) =>
                                            matchesCatalogValue(rule, propertyId, value),
                                        );
                                        const label = t(pressed ? 'removeValueFilter' : 'filterByValue', {
                                            field: field.label,
                                            value: text,
                                        });
                                        return (
                                            <Button
                                                key={field.key}
                                                variant="link"
                                                size="sm"
                                                type="button"
                                                className="min-w-0 justify-start px-2 font-normal tabular-nums aria-pressed:underline"
                                                title={label}
                                                aria-label={label}
                                                aria-pressed={pressed}
                                                onClick={() => {
                                                    setFilters((current) =>
                                                        toggleCatalogFilter(current, propertyId, value),
                                                    );
                                                    setLimit(60);
                                                }}
                                            >
                                                <span className="truncate">{text}</span>
                                            </Button>
                                        );
                                    })}
                                </div>
                            );
                            return editable ? (
                                <ContextMenu key={item.code}>
                                    <ContextMenuTrigger render={row} />
                                    <ContextMenuContent>
                                        <ContextMenuItem onClick={() => setEdit({ mode: 'rename', item })}>
                                            <Pencil />
                                            {t('rename')}
                                        </ContextMenuItem>
                                        {!catalog.provided && (
                                            <ContextMenuItem onClick={() => setEdit({ mode: 'duplicate', item })}>
                                                <Copy />
                                                {tc('duplicate')}
                                            </ContextMenuItem>
                                        )}
                                        <ContextMenuItem onClick={() => changeEntry(item, 'toggle')}>
                                            {item.disabled ? <Eye /> : <EyeOff />}
                                            {t(item.disabled ? 'enable' : 'disable')}
                                        </ContextMenuItem>
                                        {!catalog.provided && (
                                            <ContextMenuItem variant="destructive" onClick={() => setRemoving(item)}>
                                                <Trash2 />
                                                {t('remove')}
                                            </ContextMenuItem>
                                        )}
                                    </ContextMenuContent>
                                </ContextMenu>
                            ) : (
                                row
                            );
                        })}
                    </div>
                </div>
                {!rows.length && <p className="py-6 text-center text-sm text-muted-foreground">{t('empty')}</p>}
                {limit < rows.length && (
                    <Button variant="outline" onClick={() => setLimit(limit + 60)}>
                        {t('more')}
                    </Button>
                )}
            </div>
            {removing && (
                <ConfirmDialog
                    title={t('removeTitle')}
                    description={
                        <>
                            {removing.name} · {t('removeText')}
                        </>
                    }
                    confirmLabel={t('remove')}
                    onCancel={() => setRemoving(null)}
                    onConfirm={() => {
                        changeEntry(removing, 'remove');
                        setRemoving(null);
                    }}
                />
            )}
            {edit && <CatalogEditor {...edit} workspace={workspace} catalog={catalog} close={closeEditor} />}
        </section>
    );
}
