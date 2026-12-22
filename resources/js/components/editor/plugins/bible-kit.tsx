import { BookOpen, Pencil } from 'lucide-react';
import type { TElement } from 'platejs';
import { createPlatePlugin, type PlateEditor, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BibleDialog as BiblePicker } from '@/components/bible/BibleDialog';
import { type BibleReference, type BibleVerse, request } from '@/components/bible/bible-api';
import { bibleTextSizeClass, bibleTextStyle } from '@/components/editor/bible-text-style';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export { type BibleReference, type BibleVerse, fetchBibleVerses } from '@/components/bible/bible-api';
export type BibleDisplay = 'none' | 'popup' | 'inline';
export type Reference = TElement &
    BibleReference & { display?: BibleDisplay; verses?: BibleVerse[]; versePerLine?: boolean };
export const BibleContext = createContext<{ edit: (element: Reference) => void; select: (element: Reference) => void }>(
    { edit: () => {}, select: () => {} },
);

function BibleElement(props: PlateElementProps<Reference>) {
    const { element } = props;
    const { edit, select } = useContext(BibleContext);
    const readOnly = useReadOnly();
    return (
        <PlateElement {...props} as="span">
            <span contentEditable={false}>
                <BibleReferenceDisplay
                    reference={element}
                    onSelect={readOnly ? undefined : () => select(element)}
                    onEdit={readOnly ? undefined : () => edit(element)}
                />
            </span>
            {props.children}
        </PlateElement>
    );
}

export function BibleReferenceDisplay({
    reference,
    onSelect,
    onEdit,
}: {
    reference: Reference;
    onSelect?: () => void;
    onEdit?: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const translations = useBibleTranslations();
    const translation = translations.find((item) => item.translation === reference.translation);
    const style = bibleTextStyle(translation);
    if (!reference.display || reference.display === 'popup')
        return <BibleReferencePopover reference={reference} onSelect={onSelect} onEdit={onEdit} />;
    const isEmbedded = reference.display === 'inline';
    const label = (
        <>
            <BookOpen aria-hidden="true" className="relative top-[0.125em] mr-1 inline size-[1em] text-foreground/50" />
            <span className="text-primary">{reference.label}</span>
        </>
    );
    const content = isEmbedded ? (
        <>
            <span
                className={`block ${bibleTextSizeClass(translation) ?? ''}`}
                dir={style.dir}
                lang={style.lang}
                style={{ fontFamily: style.fontFamily }}
            >
                {reference.verses?.map((verse, index) => (
                    <span
                        key={`${verse.chapter}-${verse.verse}`}
                        className={reference.versePerLine ? 'block' : undefined}
                    >
                        {index > 0 && !reference.versePerLine ? ' ' : ''}
                        <sup dir="ltr">{verse.verse}</sup> {verse.text}
                    </span>
                ))}
            </span>
            <span className="block text-right">{label}</span>
        </>
    ) : (
        label
    );
    return onSelect ? (
        <button
            type="button"
            className={isEmbedded ? 'block w-full cursor-pointer text-left' : 'inline cursor-pointer text-left'}
            title={tEditor('openBiblePassageInInspector')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
                event.stopPropagation();
                onSelect();
            }}
        >
            {content}
        </button>
    ) : (
        <span className={isEmbedded ? 'block' : undefined}>{content}</span>
    );
}

export function BibleReferencePopover({
    reference: element,
    onEdit,
    onSelect,
}: {
    reference: BibleReference;
    onEdit?: () => void;
    onSelect?: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const translations = useBibleTranslations();
    const translation = translations.find((item) => item.translation === element.translation);
    const textStyle = bibleTextStyle(translation);
    const [open, setOpen] = useState(false);
    const [verses, setVerses] = useState<BibleVerse[] | null>(null);
    const [error, setError] = useState<'' | 'couldNotLoadTheBiblePassage'>('');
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
                if (active) setError('couldNotLoadTheBiblePassage');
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
                        className="inline-flex items-baseline gap-1 rounded"
                        aria-label={tEditor('bibleLabel', { label: element.label })}
                        onMouseDown={(event) => {
                            if (onSelect) event.preventDefault();
                        }}
                        onClick={(event) => {
                            event.stopPropagation();
                            onSelect?.();
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                        onDoubleClick={(event) => event.stopPropagation()}
                    >
                        <BookOpen aria-hidden="true" className="relative top-[0.125em] size-[1em] text-foreground/50" />
                        <span className="text-sky-600 dark:text-sky-400">{element.label}</span>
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
                            aria-label={tEditor('editBiblePassage')}
                            title={tEditor('editBiblePassage')}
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
                        {tEditor(error)}
                    </p>
                ) : verses === null ? (
                    <p className="text-sm text-muted-foreground">{tEditor('loading')}</p>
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
                    <p className="text-sm text-muted-foreground">{tEditor('noVersesFound')}</p>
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
];

export function BibleDialog({
    editor,
    selection,
    initial,
    onClose,
}: {
    editor: PlateEditor;
    selection?: PlateEditor['selection'];
    initial: Reference | null;
    onClose: () => void;
}) {
    return (
        <BiblePicker
            initial={initial}
            onClose={onClose}
            onSelect={(values, verses) => {
                if (initial) {
                    const path =
                        editor.api.findPath(initial) ??
                        (typeof initial.id === 'string'
                            ? editor.api.node<TElement>({ at: [], match: { id: initial.id } })?.[1]
                            : undefined);
                    if (!path) throw new Error();
                    editor.tf.setNodes(
                        initial.display === 'inline' || initial.verses ? { ...values, verses: verses } : values,
                        { at: path },
                    );
                } else {
                    if (selection) editor.tf.select(selection);
                    editor.tf.insertNodes({ type: 'bible_reference', ...values, children: [{ text: '' }] });
                }
            }}
        />
    );
}
