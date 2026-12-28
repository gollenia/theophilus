import { router } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { save } from '@/routes/catalogs';
import { CatalogIcon, CatalogLabel } from './CatalogPicker';
import { type Catalog, catalogDisplayValue, duplicateEntry, type Field, type ManagedItem } from './catalog';

const languages = ['de', 'en', 'fr', 'it', 'es', 'pt'] as const;
type Mode = 'duplicate' | 'settings' | 'entry' | 'edit' | 'rename' | 'import';
export type CatalogEdit = { mode: Mode; item?: ManagedItem };
const types = ['text', 'number', 'date', 'boolean', 'select'] as const;

type EditorProps = { workspace: WorkspaceSummary; close: () => void } & (
    | { mode: 'new'; catalog?: never; item?: never }
    | (CatalogEdit & { catalog: Catalog })
);

export default function CatalogEditor({ mode, item, catalog, workspace, close }: EditorProps) {
    const { t, i18n } = useTranslation('catalog');
    const language = i18n.language.startsWith('de') ? 'de' : 'en';
    const { t: tc } = useTranslation('collections');
    const [name, setName] = useState(mode === 'new' ? '' : catalog.name);
    const [base] = useState(() => ({
        schema: catalog?.version,
        importVersion: catalog?.importVersion,
        id: mode === 'duplicate' ? undefined : item?.code,
        item: mode === 'duplicate' ? undefined : item?.version,
    }));
    const [fields, setFields] = useState<Field[]>(mode === 'new' ? [] : catalog.fields.filter((f) => !f.locked));
    const [draft] = useState(() =>
        mode === 'duplicate' && item
            ? duplicateEntry(item, language, t('copyName', { name: item.name }))
            : { names: item?.local ?? {}, values: item?.values ?? {}, icon: item?.icon ?? '' },
    );
    const [names, setNames] = useState<Record<string, string>>(draft.names);
    const [values, setValues] = useState(draft.values);
    const [selectIcon, setSelectIcon] = useState(false);
    const [icon, setIcon] = useState(draft.icon);
    const [file, setFile] = useState<File>();

    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    function update(i: number, changes: Partial<Field>) {
        setFields(fields.map((f, n) => (n === i ? { ...f, ...changes } : f)));
    }
    function submit() {
        if (busy) return;
        setBusy(true);
        setError('');
        const code = catalog?.code;
        const data =
            mode === 'import'
                ? { code, file, version: base.importVersion }
                : mode === 'settings' || mode === 'new'
                  ? {
                        code,
                        name,
                        fields,
                        version: mode === 'new' ? undefined : base.schema,
                    }
                  : {
                        code,
                        entries: [
                            {
                                id: base.id ?? crypto.randomUUID(),
                                version: base.item,
                                names,
                                icon: icon || null,
                                values: Object.fromEntries(fields.map((f) => [f.key, values[f.key] ?? null])),
                            },
                        ],
                    };
        router.post(save.url({ workspace }), data, {
            preserveScroll: true,
            replace: mode === 'settings' || mode === 'import',
            onSuccess: () => {
                if (mode !== 'settings' && mode !== 'import') close();
            },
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
                    {mode === 'rename' && item ? (
                        <Label className="grid">
                            {t('name')}
                            <Input
                                autoFocus
                                maxLength={200}
                                value={names[language] ?? ''}
                                required={
                                    !catalog.provided &&
                                    !Object.entries(names).some(([key, value]) => key !== language && value)
                                }
                                placeholder={
                                    item.names[language] || item.names.en || Object.values(item.names)[0] || item.name
                                }
                                onChange={(e) => setNames({ ...names, [language]: e.target.value })}
                            />
                        </Label>
                    ) : mode === 'import' ? (
                        <>
                            <Label>{t('importHelp')}</Label>
                            {catalog.provided && <p className="text-xs text-muted-foreground">{t('importExtras')}</p>}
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
                                    <div
                                        key={fixed ? f.key : i}
                                        className="grid min-w-0 gap-2 rounded-md border border-neutral-300 p-3 dark:border-neutral-700"
                                    >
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
                            {item && mode !== 'duplicate' && (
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
                                            setIcon(type === 'lucide' ? `lucide:${value}` : value);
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
                            <h3 className="font-medium">{t('name')}</h3>
                            {languages.map((l) => (
                                <div key={l} className="flex items-center gap-2">
                                    <Label className="w-24" htmlFor={`name-${l}`}>
                                        {t(l)}
                                    </Label>
                                    <Input
                                        id={`name-${l}`}
                                        autoFocus={mode === 'duplicate' && l === language}
                                        onFocus={mode === 'duplicate' ? (event) => event.target.select() : undefined}
                                        value={names[l] ?? ''}
                                        placeholder={item?.names[l] || item?.names.en || t(l)}
                                        onChange={(e) => setNames({ ...names, [l]: e.target.value })}
                                    />
                                </div>
                            ))}
                            {catalog.fields.map((f) => {
                                const value = values[f.key];
                                const change = (v: string | boolean | number | null) =>
                                    setValues({ ...values, [f.key]: v });
                                return (
                                    <div className="grid gap-1" key={f.key}>
                                        <Label htmlFor={`field-${f.key}`}>{f.label}</Label>
                                        {f.locked ? (
                                            <span>{String(catalogDisplayValue(f, value, catalog.items) ?? '—')}</span>
                                        ) : f.type === 'select' || f.type === 'boolean' ? (
                                            <Select
                                                value={String(value ?? '')}
                                                onValueChange={(v) =>
                                                    change(v ? (f.type === 'boolean' ? v === 'true' : v) : null)
                                                }
                                            >
                                                <SelectTrigger id={`field-${f.key}`} className="w-full">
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
                                                id={`field-${f.key}`}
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
                        <Button type="button" variant="outline" onClick={close}>
                            {t('cancel')}
                        </Button>
                        <Button disabled={busy} type="submit">
                            {t(mode === 'import' ? 'import' : 'save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
