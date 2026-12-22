import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type BibleBook, type BibleReference, type BibleVerse, fetchBibleSchema, fetchBibleVerses } from './bible-api';

export function BibleDialog({
    initial,
    onSelect,
    onClose,
    onClear,
}: {
    initial: BibleReference | null;
    onSelect: (reference: BibleReference, verses: BibleVerse[]) => void;
    onClose: () => void;
    onClear?: () => void;
}) {
    const { t } = useTranslation('bible');
    const uid = useId();
    const translations = useBibleTranslations();
    const [translation, setTranslation] = useState(initial?.translation ?? 'sch_esword');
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
            onSelect(values, verses);
            onClose();
        } catch (error) {
            setError(error instanceof Error && error.message ? { message: error.message } : 'insertFailed');
        } finally {
            setSaving(false);
        }
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t('title')}</DialogTitle>
                    <DialogDescription>{t('hint')}</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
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
                        <Select
                            items={Object.fromEntries(schema.map((item) => [item.id, item.name]))}
                            value={book || null}
                            disabled={loading}
                            onValueChange={(v) => {
                                if (v) {
                                    setBook(v);
                                    setChapter(1);
                                    setStart(1);
                                    setEnd(1);
                                }
                            }}
                        >
                            <SelectTrigger id={`${uid}-book`} className="w-full">
                                <SelectValue placeholder={t('chooseBook')} />
                            </SelectTrigger>
                            <SelectContent>
                                {schema.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                        {item.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field className="gap-2">
                        <FieldLabel htmlFor={`${uid}-chapter`}>{t('chapter')}</FieldLabel>
                        <Select
                            items={Object.fromEntries(chapters.map((n) => [String(n), String(n)]))}
                            value={String(chapter)}
                            disabled={loading || !chapters.length}
                            onValueChange={(v) => {
                                if (v) {
                                    setChapter(Number(v));
                                    setStart(1);
                                    setEnd(1);
                                }
                            }}
                        >
                            <SelectTrigger id={`${uid}-chapter`} className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {chapters.map((n) => (
                                    <SelectItem key={n} value={String(n)}>
                                        {n}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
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
                    <Button type="submit" disabled={saving || loading || !book}>
                        {initial ? t('apply') : t('insert')}
                    </Button>
                    {onClear && initial && (
                        <Button type="button" variant="ghost" onClick={onClear}>
                            {t('remove')}
                        </Button>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}
