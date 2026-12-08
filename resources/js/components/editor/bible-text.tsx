import { Pencil } from 'lucide-react';
import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { Button } from '@/components/ui/button';
import { bibleTextSizeClass, bibleTextStyle } from './bible-text-style';
import { useBibleTranslations } from './bible-translations';
import type { BibleReference, BibleVerse } from './plugins/bible-kit';

export function BibleText({
    reference,
    verses,
    onEdit,
}: {
    reference: BibleReference;
    verses: BibleVerse[];
    onEdit?: () => void;
}) {
    const translations = useBibleTranslations();
    const translation = translations.find((item) => item.translation === reference.translation);
    const textStyle = bibleTextStyle(translation);
    const containerClassName = 'my-3 rounded-lg border border-neutral-300 bg-muted/30 p-4 dark:border-neutral-700';
    const content = (
        <>
            <p className={onEdit ? 'pr-8 font-semibold' : 'font-semibold'}>
                {reference.label}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                    ({translation?.name ?? reference.translation})
                </span>
            </p>
            <div className="mt-2 space-y-2">
                {verses.map((verse) => (
                    <p
                        key={`${verse.chapter}-${verse.verse}`}
                        className={bibleTextSizeClass(translation)}
                        dir={textStyle.dir}
                        lang={textStyle.lang}
                        style={{ fontFamily: textStyle.fontFamily }}
                    >
                        <sup dir="ltr">{verse.verse}</sup> {verse.text}
                    </p>
                ))}
            </div>
        </>
    );

    if (!onEdit) return <div className={containerClassName}>{content}</div>;

    return (
        <BlockEditToolbar
            className={containerClassName}
            actionLabel="Bibeltext-Aktionen"
            actions={
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="size-7"
                    aria-label="Bibeltext bearbeiten"
                    title="Bibeltext bearbeiten"
                    onClick={onEdit}
                >
                    <Pencil />
                </Button>
            }
        >
            {content}
        </BlockEditToolbar>
    );
}
