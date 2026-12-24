import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OptionCombobox } from '@/components/workspace/PagePicker';
import { type BibleBook, type BibleReference, type BibleVerse, fetchBibleSchema, fetchBibleVerses } from './bible-api';

export type BibleFormProps = {
    initial: BibleReference | null;
    onSelect: (reference: BibleReference, verses: BibleVerse[]) => void;
    onClear?: () => void;
    onCancel?: () => void;
    defaultTranslation?: string;
    disabled?: boolean;
};

export function BibleForm({ initial, onSelect, onClear, onCancel, defaultTranslation, disabled }: BibleFormProps) {
    const { t } = useTranslation('bible');
    const { t: common } = useTranslation('common');
    const uid = useId();
    const active = useRef(false);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const translations = useBibleTranslations();
    const [translation, setTranslation] = useState(initial?.translation ?? defaultTranslation ?? 'sch_esword');
    const [schema, setSchema] = useState<BibleBook[]>([]);
    const [book, setBook] = useState(initial?.book ?? '');
    const [chapter, setChapter] = useState(initial?.chapter ?? 1);
    const [start, setStart] = useState(initial?.start ?? 1);
    const [end, setEnd] = useState(initial?.end ?? 1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<'booksFailed' | 'invalidRange' | 'insertFailed' | { message: string } | null>(
        null,
    );
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setSchema([]);
        setError(null);
        fetchBibleSchema(translation)
            .then((list) => {
                if (active) {
                    setSchema(list);
                    setBook((current) => (list.some((item) => item.id === current) ? current : (list[0]?.id ?? '')));
                }
            })
            .catch(() => {
                if (active) setError('booksFailed');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [translation]);
    const selected = schema.find((item) => item.id === book);
    const chapters = selected
        ? Object.keys(selected.verses)
              .map(Number)
              .sort((a, b) => a - b)
        : [];
    const chapterAvailable = selected?.verses[String(chapter)] !== undefined;
    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (disabled || saving || loading) return;
        if (!selected || !chapterAvailable || start < 1 || end < start || end > 200) {
            setError('invalidRange');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const label = `${selected.name} ${chapter},${start}${end === start ? '' : `–${end}`}`;
            const values = { translation, book, chapter, start, end, label };
            const verses = await fetchBibleVerses(values);
            if (active.current) onSelect(values, verses);
        } catch (error) {
            setError(error instanceof Error && error.message ? { message: error.message } : 'insertFailed');
        } finally {
            setSaving(false);
        }
    }
    return (
        <form onSubmit={submit}>
            <fieldset disabled={disabled || saving} className="min-w-0 space-y-3">
                <Field className="gap-2">
                    <FieldLabel htmlFor={`${uid}-translation`}>{t('translation')}</FieldLabel>
                    <Select
                        items={Object.fromEntries(translations.map((item) => [item.translation, item.name]))}
                        value={translation}
                        onValueChange={(v) => {
                            if (v) {
                                setTranslation(v);
                                setChapter(1);
                                setStart(1);
                                setEnd(1);
                            }
                        }}
                    >
                        <SelectTrigger id={`${uid}-translation`} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {translations.map((item) => (
                                <SelectItem key={item.translation} value={item.translation}>
                                    {item.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={`${uid}-book`}>{t('book')}</FieldLabel>
                    <OptionCombobox
                        id={`${uid}-book`}
                        label={t('book')}
                        placeholder={t('chooseBook')}
                        searchPlaceholder={t('searchBook')}
                        options={schema.map((item) => ({ value: item.id, label: item.name }))}
                        value={book || null}
                        disabled={loading || !schema.length}
                        onChange={(value) => {
                            if (value === book) return;
                            setBook(value);
                            setChapter(1);
                            setStart(1);
                            setEnd(1);
                        }}
                    />
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={`${uid}-chapter`}>{t('chapter')}</FieldLabel>
                    <OptionCombobox
                        id={`${uid}-chapter`}
                        label={t('chapter')}
                        searchPlaceholder={t('searchChapter')}
                        options={chapters.map((n) => ({ value: String(n), label: String(n) }))}
                        value={String(chapter)}
                        disabled={loading || !chapters.length}
                        onChange={(value) => {
                            if (Number(value) === chapter) return;
                            setChapter(Number(value));
                            setStart(1);
                            setEnd(1);
                        }}
                    />
                </Field>
                <div className="flex gap-3">
                    <Field className="gap-2">
                        <FieldLabel htmlFor={`${uid}-start`}>{t('from')}</FieldLabel>
                        <Input
                            id={`${uid}-start`}
                            type="number"
                            min={1}
                            max={200}
                            value={start}
                            onChange={(e) => {
                                const next = Number(e.target.value);
                                setStart(next);
                                setEnd((current) => Math.max(current, next));
                            }}
                        />
                    </Field>
                    <Field className="gap-2">
                        <FieldLabel htmlFor={`${uid}-end`}>{t('to')}</FieldLabel>
                        <Input
                            id={`${uid}-end`}
                            type="number"
                            min={start}
                            max={200}
                            value={end}
                            onChange={(e) => setEnd(Number(e.target.value))}
                        />
                    </Field>
                </div>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {typeof error === 'string' ? t(error) : error.message}
                    </p>
                )}
                <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={saving || loading || !chapterAvailable}>
                        {initial ? t('apply') : t('insert')}
                    </Button>
                    {onClear && initial && (
                        <Button type="button" variant="ghost" onClick={onClear}>
                            {t('remove')}
                        </Button>
                    )}
                    {onCancel && (
                        <Button type="button" variant="ghost" onClick={onCancel}>
                            {common('cancel')}
                        </Button>
                    )}
                </div>
            </fieldset>
        </form>
    );
}
