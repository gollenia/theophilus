import { BookOpen, Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext, useEffect, useId, useState } from 'react';
import { BibleText } from '@/components/editor/bible-text';
import { bibleTextSizeClass, bibleTextStyle } from '@/components/editor/bible-text-style';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { insertInsideToggle } from '@/components/editor/toggle-structure';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { show } from '@/routes/bible';

export type BibleReference = {
    translation: string;
    book: string;
    chapter: number;
    start: number;
    end: number;
    label: string;
};
export type Reference = TElement & BibleReference;
type Schema = { id: string; name: string; order: number; verses: Record<string, number> };
export type BibleVerse = { chapter: number; verse: number; text: string };
export type BibleTextReference = Reference & { verses: BibleVerse[] };
export const BibleContext = createContext<{ edit: (element: Reference) => void }>({ edit: () => {} });

async function request(query: Record<string, string | number>) {
    const response = await fetch(show.url({ query }), { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Bibelstelle konnte nicht geladen werden.');
    return response.json();
}

function BibleElement(props: PlateElementProps<Reference>) {
    const { element } = props;
    const { edit } = useContext(BibleContext);
    const readOnly = useReadOnly();
    return (
        <PlateElement {...props} as="span">
            <span contentEditable={false}>
                <BibleReferencePopover reference={element} onEdit={readOnly ? undefined : () => edit(element)} />
            </span>
            {props.children}
        </PlateElement>
    );
}

function BibleTextElement(props: PlateElementProps<BibleTextReference>) {
    const { edit } = useContext(BibleContext);
    const readOnly = useReadOnly();
    return (
        <PlateElement {...props}>
            <div contentEditable={false}>
                <BibleText
                    reference={props.element}
                    verses={props.element.verses ?? []}
                    onEdit={readOnly ? undefined : () => edit(props.element)}
                />
            </div>
            {props.children}
        </PlateElement>
    );
}

export function BibleReferencePopover({
    reference: element,
    onEdit,
}: {
    reference: BibleReference;
    onEdit?: () => void;
}) {
    const translations = useBibleTranslations();
    const translation = translations.find((item) => item.translation === element.translation);
    const textStyle = bibleTextStyle(translation);
    const [open, setOpen] = useState(false);
    const [verses, setVerses] = useState<BibleVerse[] | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!open) return;
        setVerses(null);
        setError('');
        let active = true;
        request({
            kind: 'verses',
            translation: element.translation,
            book: element.book,
            chapter: element.chapter,
            start: element.start,
            end: element.end,
        })
            .then((data) => {
                if (active) setVerses(data.verses ?? []);
            })
            .catch(() => {
                if (active) setError('Bibelstelle konnte nicht geladen werden.');
            });
        return () => {
            active = false;
        };
    }, [open, element.translation, element.book, element.chapter, element.start, element.end]);
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                openOnHover
                delay={200}
                closeDelay={300}
                render={
                    <button
                        type="button"
                        className="inline-flex items-baseline gap-1 rounded text-primary"
                        aria-label={`Bibelstelle ${element.label} anzeigen`}
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                        onDoubleClick={(event) => event.stopPropagation()}
                    >
                        <BookOpen aria-hidden="true" className="relative top-[0.125em] size-[1em] text-foreground/50" />
                        {element.label}
                    </button>
                }
            />
            <PopoverContent className="max-h-80 w-80 max-w-[85vw] overflow-y-auto" align="start">
                <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">
                        {element.label}{' '}
                        <span className="text-xs font-normal text-muted-foreground">
                            ({translation?.name ?? element.translation})
                        </span>
                    </p>
                    {onEdit && (
                        <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label="Bibelstelle bearbeiten"
                            title="Bibelstelle bearbeiten"
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(false);
                                onEdit();
                            }}
                        >
                            <Pencil />
                        </Button>
                    )}
                </div>
                {error ? (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                ) : verses === null ? (
                    <p className="text-sm text-muted-foreground">Wird geladen …</p>
                ) : verses.length ? (
                    <div className="space-y-2">
                        {verses.map((verse) => (
                            <p
                                key={`${verse.chapter}-${verse.verse}`}
                                className={bibleTextSizeClass(translation) ?? 'text-sm'}
                                dir={textStyle.dir}
                                lang={textStyle.lang}
                                style={{ fontFamily: textStyle.fontFamily }}
                            >
                                <sup dir="ltr">{verse.verse}</sup> {verse.text}
                            </p>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">Keine Verse gefunden.</p>
                )}
            </PopoverContent>
        </Popover>
    );
}

export const BibleKit = [
    createPlatePlugin({
        key: 'bible_reference',
        node: { isElement: true, isInline: true, isVoid: true },
    }).withComponent(BibleElement),
    createPlatePlugin({
        key: 'bible_text',
        node: { isElement: true, isVoid: true },
    }).withComponent(BibleTextElement),
];

export function BibleDialog({
    editor,
    selection,
    initial,
    onClose,
    onSelect,
    onClear,
    mode = 'reference',
}: {
    editor?: PlateEditor;
    selection?: PlateEditor['selection'];
    initial: Reference | null;
    onClose: () => void;
    onSelect?: (reference: BibleReference) => void;
    onClear?: () => void;
    mode?: 'reference' | 'text';
}) {
    const uid = useId();
    const translations = useBibleTranslations();
    const [translation, setTranslation] = useState(initial?.translation ?? 'sch_esword');
    const [schema, setSchema] = useState<Schema[]>([]);
    const [book, setBook] = useState(initial?.book ?? '');
    const [chapter, setChapter] = useState(initial?.chapter ?? 1);
    const [start, setStart] = useState(initial?.start ?? 1);
    const [end, setEnd] = useState(initial?.end ?? 1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        request({ kind: 'schema', translation })
            .then((data) => {
                if (active) {
                    const list: Schema[] = data.schema ?? [];
                    setSchema(list);
                    setBook((current) => (list.some((item) => item.id === current) ? current : (list[0]?.id ?? '')));
                }
            })
            .catch(() => {
                if (active) setError('Bibelbücher konnten nicht geladen werden.');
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
            setError('Bitte einen gültigen Versbereich wählen.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            const data = await request({ kind: 'verses', translation, book, chapter, start, end });
            if (!data.verses?.length || data.verses[0].verse !== start || data.verses.at(-1)?.verse !== end)
                throw new Error('Der gewählte Versbereich ist in dieser Übersetzung nicht vollständig verfügbar.');
            const label = `${selected.name} ${chapter},${start}${end === start ? '' : `–${end}`}`;
            const values = { translation, book, chapter, start, end, label };
            if (onSelect) {
                onSelect(values);
            } else if (editor && initial) {
                const path =
                    editor.api.findPath(initial) ??
                    (typeof initial.id === 'string'
                        ? editor.api.node<TElement>({ at: [], match: { id: initial.id } })?.[1]
                        : undefined);
                if (!path) throw new Error();
                editor.tf.setNodes(mode === 'text' ? { ...values, verses: data.verses } : values, { at: path });
            } else if (editor) {
                if (selection) editor.tf.select(selection);
                if (mode === 'text') {
                    insertInsideToggle(editor, () =>
                        editor.tf.insertNodes(
                            { type: 'bible_text', ...values, verses: data.verses, children: [{ text: '' }] },
                            { select: true },
                        ),
                    );
                } else {
                    editor.tf.insertNodes({ type: 'bible_reference', ...values, children: [{ text: '' }] });
                }
            }
            onClose();
        } catch (error) {
            setError(
                error instanceof Error && error.message
                    ? error.message
                    : 'Die Bibelstelle konnte nicht geladen oder eingefügt werden.',
            );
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
                    <DialogTitle>{mode === 'text' ? 'Bibeltext' : 'Bibelstelle'}</DialogTitle>
                    <DialogDescription>Wähle die gewünschte Stelle aus.</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <Field className="gap-2">
                        <FieldLabel htmlFor={`${uid}-translation`}>Übersetzung</FieldLabel>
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
                        <FieldLabel htmlFor={`${uid}-book`}>Buch</FieldLabel>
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
                                <SelectValue placeholder="Buch auswählen" />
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
                        <FieldLabel htmlFor={`${uid}-chapter`}>Kapitel</FieldLabel>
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
                            <FieldLabel htmlFor={`${uid}-start`}>Vers von</FieldLabel>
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
                            <FieldLabel htmlFor={`${uid}-end`}>Vers bis</FieldLabel>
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
                            {error}
                        </p>
                    )}
                    <Button type="submit" disabled={saving || loading || !book}>
                        {initial ? 'Übernehmen' : 'Einfügen'}
                    </Button>
                    {onClear && initial && (
                        <Button type="button" variant="ghost" onClick={onClear}>
                            Bibelstelle entfernen
                        </Button>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}
