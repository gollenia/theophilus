import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BibleVerse, type DailyPassage, fetchBibleVerses, fetchDailyVerse } from '@/components/bible/bible-api';
import { bibleTextSizeClass, bibleTextStyle } from '@/components/editor/bible-text-style';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Button } from '@/components/ui/button';
import { createRequestCache } from '@/lib/requestCache';
import type { Widget } from '../../dashboardTypes';
import { dailyPassageLabel, localDate } from './dailyVerse';

const dailyPassages = createRequestCache<Awaited<ReturnType<typeof fetchDailyVerse>>>(5 * 60_000);
const passagesByReference = createRequestCache<BibleVerse[]>(5 * 60_000);
type Passage = { kind: 'main' | 'original'; translation: string; label: string; verses: BibleVerse[] };

function dailyPassage(passage: DailyPassage, kind: Passage['kind'], locale: string): Passage {
    return {
        kind,
        translation: passage.translation,
        label: dailyPassageLabel(passage, locale),
        verses: passage.verses,
    };
}

export function BibleWidget({ settings }: { settings: Widget['bible'] }) {
    const { t: tDash, i18n } = useTranslation('dashboard');

    const [passages, setPassages] = useState<Passage[] | null>(null);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [day, setDay] = useState(() => localDate(new Date()));
    const daily = settings?.mode === 'daily';
    const fixed = daily ? undefined : settings?.reference;
    const translation = daily ? settings.translation : fixed?.translation;
    const translations = useBibleTranslations(!!translation);
    const showOriginal = daily && (settings?.show_original ?? false);
    useEffect(() => {
        if (!daily) return;
        let timer: ReturnType<typeof setTimeout>;
        function update() {
            const now = new Date();
            setDay(localDate(now));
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

    useEffect(() => {
        if (!translation) return;
        let active = true;
        const controller = new AbortController();
        setPassages(null);
        setError('');
        async function load(id: string) {
            if (daily) {
                const result = await dailyPassages.load(
                    JSON.stringify([id, day, showOriginal]),
                    (signal) => fetchDailyVerse(id, day, showOriginal, signal),
                    controller.signal,
                );
                if (active)
                    setPassages([
                        dailyPassage(result.passage, 'main', i18n.language),
                        ...(result.original ? [dailyPassage(result.original, 'original', i18n.language)] : []),
                    ]);
            } else if (fixed) {
                const verses = await passagesByReference.load(
                    JSON.stringify([id, fixed.book, fixed.chapter, fixed.start, fixed.end]),
                    (signal) => fetchBibleVerses(fixed, signal),
                    controller.signal,
                );
                if (active) setPassages([{ kind: 'main', translation: id, label: fixed.label, verses }]);
            }
        }
        void load(translation).catch((reason) => {
            if (active) setError(reason instanceof Error ? reason.message : tDash('passageError'));
        });
        return () => {
            active = false;
            controller.abort();
        };
    }, [translation, fixed, daily, showOriginal, day, retry, i18n.language, tDash]);
    if (!translation) return <p className="text-sm text-muted-foreground">{tDash('configureBible')}</p>;
    if (error)
        return (
            <div className="space-y-2 text-sm">
                <p role="status">{error}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setRetry((n) => n + 1)}>
                    {tDash('retry')}
                </Button>
            </div>
        );
    if (!passages)
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {tDash('loadingBible')}
            </p>
        );
    return (
        <div className="my-auto space-y-5">
            {passages.map((passage) => {
                const metadata = translations.find((item) => item.translation === passage.translation);
                const style = bibleTextStyle(metadata);
                return (
                    <figure key={passage.kind} className="space-y-3">
                        <blockquote
                            className={`font-serif leading-relaxed ${bibleTextSizeClass(metadata) ?? 'text-base'}`}
                            dir={style.dir}
                            lang={style.lang}
                            style={{ fontFamily: style.fontFamily }}
                        >
                            {passage.verses.map((verse, index) => (
                                <span key={`${verse.chapter}-${verse.verse}`}>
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
                            <strong className="font-medium text-foreground">{passage.label}</strong> ·{' '}
                            {metadata?.name ?? passage.translation}
                        </figcaption>
                    </figure>
                );
            })}
        </div>
    );
}
