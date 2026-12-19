import { useEffect, useState } from 'react';
import { type BibleReference, type BibleVerse, fetchBibleSchema, fetchBibleVerses } from '@/components/bible/bible-api';
import { bibleTextSizeClass, bibleTextStyle } from '@/components/editor/bible-text-style';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Button } from '@/components/ui/button';
import type { Widget } from '../../dashboardTypes';
import { dailyReference, localDay } from './dailyVerse';

type Passage = { reference: BibleReference; verses: BibleVerse[] };

export function BibleWidget({ settings }: { settings: Widget['bible'] }) {
    const translations = useBibleTranslations();
    const [passage, setPassage] = useState<Passage | null>(null);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [day, setDay] = useState(() => localDay(new Date()));
    const daily = settings?.mode === 'daily';
    const fixed = daily ? undefined : settings?.reference;
    const translation = daily ? settings.translation : fixed?.translation;
    useEffect(() => {
        if (!daily) return;
        let timer: ReturnType<typeof setTimeout>;
        function update() {
            const now = new Date();
            setDay(localDay(now));
            const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            clearTimeout(timer);
            timer = setTimeout(update, tomorrow.getTime() - now.getTime());
        }
        update();
        document.addEventListener('visibilitychange', update);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, [daily]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: Retry explicitly reloads the same passage.
    useEffect(() => {
        if (!translation) return;
        let active = true;
        setPassage(null);
        setError('');
        async function load(id: string) {
            const reference = fixed ?? dailyReference(await fetchBibleSchema(id), id, day);
            if (!active) return;
            const verses = await fetchBibleVerses(reference);
            if (active) setPassage({ reference, verses });
        }
        void load(translation).catch((reason) => {
            if (active) setError(reason instanceof Error ? reason.message : 'Bibelstelle konnte nicht geladen werden.');
        });
        return () => {
            active = false;
        };
    }, [translation, fixed, day, retry]);
    if (!translation)
        return (
            <p className="text-sm text-muted-foreground">
                Wähle im Inspektor eine Bibelstelle aus oder aktiviere „Vers des Tages“.
            </p>
        );
    if (error)
        return (
            <div className="space-y-2 text-sm">
                <p role="status">{error}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setRetry((n) => n + 1)}>
                    Erneut versuchen
                </Button>
            </div>
        );
    if (!passage)
        return (
            <p role="status" className="text-sm text-muted-foreground">
                Bibelstelle wird geladen …
            </p>
        );
    const metadata = translations.find((item) => item.translation === translation);
    const style = bibleTextStyle(metadata);
    return (
        <figure className="my-auto space-y-3">
            <blockquote
                className={`font-serif leading-relaxed ${bibleTextSizeClass(metadata) ?? 'text-base'}`}
                dir={style.dir}
                lang={style.lang}
                style={{ fontFamily: style.fontFamily }}
            >
                {passage.verses.map((verse, index) => (
                    <span key={verse.verse}>
                        {index > 0 ? ' ' : ''}
                        {passage.verses.length > 1 && (
                            <sup className="text-muted-foreground" dir="ltr">
                                {verse.verse}{' '}
                            </sup>
                        )}
                        {verse.text}
                    </span>
                ))}
            </blockquote>
            <figcaption className="text-right text-xs text-muted-foreground">
                <strong className="font-medium text-foreground">{passage.reference.label}</strong> ·{' '}
                {metadata?.name ?? translation}
            </figcaption>
        </figure>
    );
}
