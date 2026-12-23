import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { propertyTypes } from './propertyTypes';
import { fieldTypes, move, newField, type RepeaterField } from './repeater';

export function RepeaterControls({
    index,
    count,
    onMove,
    onDelete,
}: {
    index: number;
    count: number;
    onMove: (offset: number) => void;
    onDelete?: () => void;
}) {
    const { t } = useTranslation('collections');
    return (
        <div className="flex items-center">
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="max-md:size-10"
                disabled={!index}
                aria-label={t('repeater.up')}
                onClick={() => onMove(-1)}
            >
                <ArrowUp />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="max-md:size-10"
                disabled={index === count - 1}
                aria-label={t('repeater.down')}
                onClick={() => onMove(1)}
            >
                <ArrowDown />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="max-md:size-10 hover:text-destructive"
                disabled={!onDelete}
                aria-label={t('delete')}
                onClick={onDelete}
            >
                <Trash2 />
            </Button>
        </div>
    );
}

export function RepeaterFields({
    fields,
    onChange,
}: {
    fields: RepeaterField[];
    onChange: (fields: RepeaterField[]) => void;
}) {
    const { t } = useTranslation('collections');
    return (
        <div className="grid min-w-0 gap-3">
            <p className="text-sm font-medium">{t('repeater.fields')}</p>
            {fields.map((field, i) => {
                const patch = (changes: Partial<RepeaterField>) =>
                    onChange(fields.map((f) => (f === field ? { ...f, ...changes } : f)));
                return (
                    <fieldset
                        key={field.key}
                        className="grid min-w-0 gap-2 rounded-lg border border-neutral-300 p-2 dark:border-neutral-700"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">
                                {t('repeater.field', { count: i + 1 })}
                            </span>
                            <RepeaterControls
                                index={i}
                                count={fields.length}
                                onMove={(n) => onChange(move(fields, i, n))}
                                onDelete={
                                    fields.length > 1 ? () => onChange(fields.filter((f) => f !== field)) : undefined
                                }
                            />
                        </div>
                        <Input
                            required
                            maxLength={100}
                            aria-label={t('name')}
                            placeholder={t('name')}
                            value={field.label}
                            onChange={(event) => patch({ label: event.target.value })}
                        />
                        <Select
                            value={field.type}
                            onValueChange={(type) => {
                                if (type) patch({ type, options: type === 'select' ? [] : undefined });
                            }}
                        >
                            <SelectTrigger aria-label={t('type')} className="w-full">
                                <SelectValue>{t(`types.${field.type}`)}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {fieldTypes.map((type) => {
                                    const Icon = propertyTypes[type].icon;
                                    return (
                                        <SelectItem key={type} value={type}>
                                            <Icon className="size-4" />
                                            {t(`types.${type}`)}
                                        </SelectItem>
                                    );
                                })}
                            </SelectContent>
                        </Select>
                        {field.type === 'select' && (
                            <Textarea
                                required
                                aria-label={t('repeater.options')}
                                placeholder={t('repeater.options')}
                                value={field.options?.join('\n') ?? ''}
                                onChange={(e) => patch({ options: e.target.value.split('\n') })}
                            />
                        )}
                    </fieldset>
                );
            })}
            <Button
                type="button"
                variant="outline"
                disabled={fields.length >= 24}
                onClick={() => onChange([...fields, newField()])}
            >
                <Plus />
                {t('repeater.addField')}
            </Button>
        </div>
    );
}

export function fieldData(fields: RepeaterField[]) {
    const used = new Set(fields.map((f) => f.key));
    return fields.map((field) => {
        let key = field.key;
        if (key.startsWith('-')) {
            const slug = field.label
                .normalize('NFKD')
                .toLowerCase()
                .replace(/\p{M}/gu, '')
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_+|_+$/g, '')
                .slice(0, 36);
            const base = slug ? `f_${slug}` : `f_${key.slice(1)}`;
            key = base;
            let suffix = 2;
            while (used.has(key)) key = `${base}_${suffix++}`;
            used.add(key);
        }
        return { ...field, key, options: field.options?.map((o) => o.trim()).filter(Boolean) };
    });
}
