import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    return (
        <div className="my-3 rounded-lg border border-neutral-300 bg-muted/30 p-4 dark:border-neutral-700">
            <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">
                    {reference.label}{' '}
                    <span className="text-xs font-normal text-muted-foreground">
                        ({reference.translation.toUpperCase()})
                    </span>
                </p>
                {onEdit && (
                    <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        aria-label="Bibeltext bearbeiten"
                        onClick={onEdit}
                    >
                        <Pencil />
                    </Button>
                )}
            </div>
            <div className="mt-2 space-y-2">
                {verses.map((verse) => (
                    <p key={`${verse.chapter}-${verse.verse}`}>
                        <sup>{verse.verse}</sup> {verse.text}
                    </p>
                ))}
            </div>
        </div>
    );
}
