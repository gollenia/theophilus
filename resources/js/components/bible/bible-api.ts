import i18n from 'i18next';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { show } from '@/routes/bible';
export type BibleReference = {
    translation: string;
    book: string;
    chapter: number;
    start: number;
    end: number;
    label: string;
};
export type BibleBook = { id: string; name: string; order: number; verses: Record<string, number> };
export type BibleVerse = { chapter: number; verse: number; text: string };
export type DailyPassage = { translation: string; book: string; verses: BibleVerse[] };
export type DailyVerse = { date: string; passage: DailyPassage; original?: DailyPassage };
export async function request(query: Record<string, string | number>, signal?: AbortSignal) {
    const response = await fetch(show.url({ query }), {
        signal: backgroundSignal(signal),
        headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.message === 'string' ? data.message : i18n.t('bible:loadFailed'));
    }
    return response.json();
}

export async function fetchDailyVerse(
    translation: string,
    date: string,
    original: boolean,
    signal?: AbortSignal,
): Promise<DailyVerse> {
    const data: DailyVerse = await request(
        { kind: 'verse-of-the-day', translation, date, original: original ? 1 : 0 },
        signal,
    );
    if (!data.passage?.verses?.length || (original && !data.original?.verses?.length)) {
        throw new Error(i18n.t('bible:dailyFailed'));
    }
    return data;
}

export async function fetchBibleVerses(reference: BibleReference, signal?: AbortSignal): Promise<BibleVerse[]> {
    const data = await request(
        {
            kind: 'verses',
            translation: reference.translation,
            book: reference.book,
            chapter: reference.chapter,
            start: reference.start,
            end: reference.end,
        },
        signal,
    );
    const verses: BibleVerse[] = data.verses ?? [];
    if (!verses.length || verses[0].verse !== reference.start || verses.at(-1)?.verse !== reference.end) {
        throw new Error(i18n.t('bible:missingVerses'));
    }
    return verses;
}

export async function fetchBibleSchema(translation: string): Promise<BibleBook[]> {
    const data = await request({ kind: 'schema', translation });
    return data.schema ?? [];
}
