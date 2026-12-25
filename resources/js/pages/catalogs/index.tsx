import { Head, Link, router } from '@inertiajs/react';
import { Download, Library, Plus, Settings2, Trash2, Undo2, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogIcon, CatalogLabel, matchesItem } from '@/components/catalogs/CatalogPicker';
import type { Catalog, Catalogs, Field, ManagedItem } from '@/components/catalogs/catalog';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type ArticleTreeItem, WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { useFormatters } from '@/i18n';
import { exportMethod, index, save } from '@/routes/catalogs';

type Props = {
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
    articles: ArticleTreeItem[];
    catalogs: Catalogs;
    active: string;
    items: ManagedItem[];
};
const languages = ['de', 'en', 'fr', 'it', 'es', 'pt'] as const;
type Mode = 'new' | 'settings' | 'entry' | 'edit' | 'import';
type Edit = { mode: Mode; item?: ManagedItem };
const types = ['text', 'number', 'date', 'boolean', 'select'] as const;

export default function CatalogPage(props: Props) {
    const { t } = useTranslation('catalog');
    const { workspace, workspaces, articles } = props;
    return (
        <WorkspaceShell workspace={workspace} workspaces={workspaces} articles={articles}>
            <Head title={t('title')} />
            <Manager key={props.active} {...props} />
        </WorkspaceShell>
    );
}

function Manager({ catalogs, workspace, active, items }: Props) {
    const { t, i18n } = useTranslation('catalog');
    const format = useFormatters();
    const catalog = catalogs[active];
    const editable = workspace.role !== 'viewer';
    const [edit, setEdit] = useState<Edit | null>(null);
    const [search, query] = useState('');
    const [filter, setFilter] = useState('');
    const [language, setLanguage] = useState(i18n.language.startsWith('de') ? 'de' : 'en');
    const [missing, setMissing] = useState(false);
    const [limit, setLimit] = useState(60);
    const rows = useMemo(
        () =>
            items
                .filter(
                    (item) =>
                        !item.deleted &&
                        (!missing || !(item.local?.[language] || item.names[language])) &&
                        matchesItem(
                            {
                                ...item,
                                search: [...Object.values(item.names), ...Object.values(item.local ?? {})].join(' '),
                            },
                            search,
                        ),
                )
                .sort((a, b) => a.name.localeCompare(b.name, language)),
        [search, items, missing, language],
    );
    return (
        <section className="@container mx-auto max-w-6xl px-5 py-8 sm:px-10">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
                <h1 className="flex items-center gap-3 text-2xl font-semibold">
                    <Library />
                    {t('title')}
                </h1>
                {editable && (
                    <Button size="sm" onClick={() => setEdit({ mode: 'new' })}>
                        <Plus />
                        {t('new')}
                    </Button>
                )}
            </div>
            <div className="grid gap-6 @3xl:grid-cols-[13rem_minmax(0,1fr)]">
                <nav className="min-w-0 space-y-3">
                    <Input
                        type="search"
                        placeholder={t('filter')}
                        aria-label={t('filter')}
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                    {[true, false].map((group) => {
                        const list = Object.values(catalogs).filter(
                            (c) => c.provided === group && c.name.toLowerCase().includes(filter.toLowerCase()),
                        );
                        return list.length ? (
                            <div key={String(group)}>
                                <h2 className="mb-1 text-xs font-medium text-muted-foreground">
                                    {t(group ? 'provided' : 'own')}
                                </h2>
                                <div className="flex flex-wrap gap-1 @3xl:grid">
                                    {list.map((c) => (
                                        <Link
                                            className="truncate rounded-md px-2 py-1.5 text-sm hover:bg-muted aria-[current=page]:bg-accent"
                                            aria-current={active === c.code ? 'page' : undefined}
                                            key={c.code}
                                            href={index.url({ workspace }, { query: { catalog: c.code } })}
                                        >
                                            {c.name}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ) : null;
                    })}
                </nav>
                <div className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="mr-auto text-xl font-semibold">
                            {catalog.name}{' '}
                            <span className="text-sm font-normal text-muted-foreground">
                                {format.number(rows.length)}
                            </span>
                        </h2>
                        {editable && (
                            <Button variant="outline" size="sm" onClick={() => setEdit({ mode: 'settings' })}>
                                <Settings2 />
                                {t('fields')}
                            </Button>
                        )}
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
                        <Select value={language} onValueChange={(v) => v && setLanguage(v)}>
                            <SelectTrigger aria-label={t('language')}>
                                <SelectValue>{language.toUpperCase()}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {languages.map((l) => (
                                    <SelectItem value={l} key={l}>
                                        {t(l)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Label className="text-xs">
                            <Checkbox checked={missing} onCheckedChange={(v) => setMissing(!!v)} />
                            {t('missing')}
                        </Label>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                        {editable && (
                            <Button variant="ghost" size="sm" onClick={() => setEdit({ mode: 'import' })}>
                                <Upload />
                                {t('import')}
                            </Button>
                        )}
                        {['json', 'csv'].map((format) => (
                            <Button
                                key={format}
                                variant="ghost"
                                size="sm"
                                render={<a href={exportMethod.url({ workspace, code: active, format })} download />}
                            >
                                <Download />
                                {t(format === 'csv' ? 'exportCsv' : 'exportJson')}
                            </Button>
                        ))}
                    </div>
                    {catalog.provided && <p className="text-xs text-muted-foreground">{t('importExtras')}</p>}
                    <div className="divide-y border-y text-sm">
                        {rows.slice(0, limit).map((item) => (
                            <button
                                type="button"
                                className="grid w-full grid-cols-2 items-center gap-2 py-2 text-left enabled:hover:bg-muted @xl:grid-cols-[1fr_1fr_10rem]"
                                key={item.code}
                                disabled={!editable}
                                onClick={() => setEdit({ mode: 'edit', item })}
                            >
                                <CatalogLabel item={item} />
                                <span className="truncate">
                                    {item.local?.[language] || item.names[language] || (
                                        <span className="text-muted-foreground">{t('fallback')}</span>
                                    )}
                                </span>
                                <span className="hidden text-right text-xs text-muted-foreground @xl:block">
                                    {item.local?.[language] ? t('local') : item.names[language] ? t('provided') : ''}
                                </span>
                            </button>
                        ))}
                    </div>
                    {!rows.length && <p className="py-6 text-center text-sm text-muted-foreground">{t('empty')}</p>}
                    {limit < rows.length && (
                        <Button variant="outline" onClick={() => setLimit(limit + 60)}>
                            {t('more')}
                        </Button>
                    )}
                </div>
            </div>
            {edit && (
                <Editor
                    {...edit}
                    workspace={workspace}
                    language={language}
                    catalog={catalog}
                    close={() => setEdit(null)}
                />
            )}
        </section>
    );
}

function Editor({
    mode,
    item,
    catalog,
    workspace,
    language,
    close,
}: Edit & { catalog: Catalog; workspace: WorkspaceSummary; language: string; close: () => void }) {
    const { t } = useTranslation('catalog');
    const { t: tc } = useTranslation('collections');
    const [name, setName] = useState(mode === 'new' ? '' : catalog.name);
    const [base] = useState(() => ({
        schema: catalog.version,
        importVersion: catalog.importVersion,
        item: item?.version,
    }));
    const [fields, setFields] = useState<Field[]>(mode === 'new' ? [] : catalog.fields.filter((f) => !f.locked));
    const [names, setNames] = useState<Record<string, string>>(item?.local ?? {});
    const [values, setValues] = useState(item?.values ?? {});
    const [selectIcon, setSelectIcon] = useState(false);
    const [icon, setIcon] = useState(item?.icon ?? '');
    const [file, setFile] = useState<File>();
    const [confirm, ask] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    function update(i: number, changes: Partial<Field>) {
        setFields(fields.map((f, n) => (n === i ? { ...f, ...changes } : f)));
    }
    function submit(remove = false) {
        if (busy) return;
        setBusy(true);
        setError('');
        const code = catalog.code;
        const data = remove
            ? { code, remove: item?.code, version: base.item }
            : mode === 'import'
              ? { code, file, version: base.importVersion }
              : mode === 'settings' || mode === 'new'
                ? {
                      code: mode === 'new' ? undefined : code,
                      name,
                      fields,
                      version: mode === 'new' ? undefined : base.schema,
                  }
                : {
                      code,
                      entries: [
                          {
                              id: item?.code ?? crypto.randomUUID(),
                              version: base.item,
                              names,
                              icon: icon || null,
                              values: Object.fromEntries(fields.map((f) => [f.key, values[f.key] ?? null])),
                          },
                      ],
                  };
        router.post(save.url({ workspace }), data, {
            preserveScroll: true,
            onSuccess: () => close(),
            onError: (errors) => setError(Object.values(errors).join(' ')),
            onFinish: () => setBusy(false),
        });
    }
    return (
        <Dialog
            open
            onOpenChange={(v) => {
                if (!v && !busy) close();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
                <DialogTitle>{t(mode)}</DialogTitle>
                <form
                    className="grid min-w-0 gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                    }}
                >
                    {mode === 'import' ? (
                        <>
                            <Label>{t('importHelp')}</Label>
                            <Input
                                type="file"
                                required
                                accept=".json,.csv"
                                aria-label={t('import')}
                                onChange={(e) => setFile(e.target.files?.[0])}
                            />
                        </>
                    ) : mode === 'new' || mode === 'settings' ? (
                        <>
                            {(mode === 'new' || !catalog.provided) && (
                                <Label className="grid">
                                    {t('name')}
                                    <Input required value={name} onChange={(e) => setName(e.target.value)} />
                                </Label>
                            )}
                            {fields.map((f, i) => {
                                const fixed =
                                    mode !== 'new' &&
                                    catalog.fields.some((x) => x === f || (x.key === f.key && !x.locked)) &&
                                    i < catalog.fields.filter((x) => !x.locked).length;
                                return (
                                    <div key={fixed ? f.key : i} className="grid min-w-0 gap-2 rounded-md border p-3">
                                        <div className="flex items-center gap-2">
                                            <Input
                                                required
                                                placeholder={t('fieldName')}
                                                aria-label={t('fieldName')}
                                                value={f.label}
                                                onChange={(e) => update(i, { label: e.target.value })}
                                            />
                                            <Select
                                                disabled={fixed}
                                                value={f.type}
                                                onValueChange={(type) => {
                                                    if (type) update(i, { type, options: undefined });
                                                }}
                                            >
                                                <SelectTrigger aria-label={t('type')}>
                                                    <SelectValue>{tc(`types.${f.type}`)}</SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {types.map((type) => (
                                                        <SelectItem key={type} value={type}>
                                                            {tc(`types.${type}`)}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {!fixed && (
                                                <Button
                                                    type="button"
                                                    size="icon-sm"
                                                    variant="ghost"
                                                    aria-label={t('remove')}
                                                    onClick={() => setFields(fields.filter((_, n) => n !== i))}
                                                >
                                                    <Trash2 />
                                                </Button>
                                            )}
                                        </div>
                                        <Input
                                            required
                                            disabled={fixed}
                                            pattern="[a-z][a-z0-9_]{0,47}"
                                            title={t('keyHint')}
                                            placeholder={t('key')}
                                            aria-label={t('key')}
                                            value={f.key}
                                            onChange={(e) => update(i, { key: e.target.value })}
                                        />
                                        {f.type === 'select' && (
                                            <Input
                                                required
                                                placeholder={t('options')}
                                                aria-label={t('options')}
                                                value={f.options?.join(',') ?? ''}
                                                onChange={(e) => update(i, { options: e.target.value.split(',') })}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFields([...fields, { key: '', label: '', type: 'text' }])}
                            >
                                <Plus />
                                {t('add')}
                            </Button>
                        </>
                    ) : (
                        <>
                            {item && (
                                <div className="flex items-center justify-between gap-2">
                                    <CatalogLabel item={item} />
                                    <span className="truncate text-xs text-muted-foreground">{item.code}</span>
                                </div>
                            )}
                            {!catalog.provided && (
                                <div className="flex items-center gap-2">
                                    <IconSelectorDialog
                                        title={t('icon')}
                                        description={t('iconHint')}
                                        open={selectIcon}
                                        onOpenChange={setSelectIcon}
                                        onSelectIcon={(type, value) => {
                                            setIcon(type === 'lucide' ? 'lucide:' + value : value);
                                            setSelectIcon(false);
                                        }}
                                        trigger={
                                            <Button type="button" variant="outline">
                                                <CatalogIcon icon={icon} />
                                                {t('icon')}
                                            </Button>
                                        }
                                    />
                                    {icon && (
                                        <Button type="button" variant="ghost" onClick={() => setIcon('')}>
                                            {t('clear')}
                                        </Button>
                                    )}
                                </div>
                            )}
                            <h3 className="font-medium">{t('translations')}</h3>
                            {languages
                                .filter((l) => [language, 'en', 'de'].includes(l) || names[l])
                                .map((l) => (
                                    <div key={l} className="flex items-center gap-2">
                                        <Label className="w-24" htmlFor={'name-' + l}>
                                            {t(l)}
                                        </Label>
                                        <Input
                                            id={'name-' + l}
                                            value={names[l] ?? ''}
                                            placeholder={item?.names[l] || t('fallback')}
                                            onChange={(e) => setNames({ ...names, [l]: e.target.value })}
                                        />
                                        {catalog.provided && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                title={t('reset')}
                                                aria-label={t('reset')}
                                                disabled={!names[l]}
                                                onClick={() => setNames({ ...names, [l]: '' })}
                                            >
                                                <Undo2 />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            {catalog.fields.map((f) => {
                                const value = values[f.key];
                                const change = (v: string | boolean | number | null) =>
                                    setValues({ ...values, [f.key]: v });
                                return (
                                    <div className="grid gap-1" key={f.key}>
                                        <Label htmlFor={'field-' + f.key}>{f.label}</Label>
                                        {f.locked ? (
                                            <span>{String(value ?? '—')}</span>
                                        ) : f.type === 'select' || f.type === 'boolean' ? (
                                            <Select
                                                value={String(value ?? '')}
                                                onValueChange={(v) =>
                                                    change(v ? (f.type === 'boolean' ? v === 'true' : v) : null)
                                                }
                                            >
                                                <SelectTrigger id={'field-' + f.key} className="w-full">
                                                    <SelectValue>
                                                        {value == null
                                                            ? t('optional')
                                                            : typeof value === 'boolean'
                                                              ? tc(value ? 'yes' : 'no')
                                                              : value}
                                                    </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="">{t('optional')}</SelectItem>
                                                    {f.type === 'boolean' ? (
                                                        <>
                                                            <SelectItem value="true">{tc('yes')}</SelectItem>
                                                            <SelectItem value="false">{tc('no')}</SelectItem>
                                                        </>
                                                    ) : (
                                                        f.options?.map((o) => (
                                                            <SelectItem value={o} key={o}>
                                                                {o}
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        ) : (
                                            <Input
                                                id={'field-' + f.key}
                                                type={f.type}
                                                step={f.type === 'number' ? 'any' : undefined}
                                                value={String(value ?? '')}
                                                onChange={(e) =>
                                                    change(
                                                        !e.target.value
                                                            ? null
                                                            : f.type === 'number'
                                                              ? e.target.valueAsNumber
                                                              : e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </>
                    )}
                    {error && (
                        <p role="alert" className="text-destructive">
                            {error}
                        </p>
                    )}
                    <DialogFooter>
                        {mode === 'edit' && !catalog.provided && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="mr-auto text-destructive"
                                onClick={() => ask(true)}
                            >
                                <Trash2 />
                                {t('remove')}
                            </Button>
                        )}
                        <Button type="button" variant="outline" onClick={close}>
                            {t('cancel')}
                        </Button>
                        <Button disabled={busy} type="submit">
                            {t(mode === 'import' ? 'import' : 'save')}
                        </Button>
                    </DialogFooter>
                </form>
                {confirm && (
                    <ConfirmDialog
                        title={t('removeTitle')}
                        description={t('removeText')}
                        confirmLabel={t('remove')}
                        onCancel={() => ask(false)}
                        onConfirm={() => {
                            ask(false);
                            submit(true);
                        }}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
