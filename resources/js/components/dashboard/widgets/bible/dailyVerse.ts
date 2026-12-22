import i18n from 'i18next';
import type { BibleBook, BibleReference, DailyPassage } from '@/components/bible/bible-api';

export function localDay(date: Date) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function localDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export class DailyVerseError extends Error {
    readonly code: 'noVerses' | 'dailyError';

    constructor(code: DailyVerseError['code']) {
        super(i18n.isInitialized ? i18n.t(`dashboard:${code}`) : code);
        this.code = code;
    }
}

export function dailyPassageLabel(passage: DailyPassage, locale = 'de'): string {
    const separator = locale === 'en' ? ':' : ',';
    const first = passage.verses[0];
    const last = passage.verses[passage.verses.length - 1];
    const end =
        first.chapter !== last.chapter
            ? `–${last.chapter}${separator}${last.verse}`
            : first.verse !== last.verse
              ? `–${last.verse}`
              : '';
    return `${passage.book} ${first.chapter}${separator}${first.verse}${end}`;
}

// Until the API publishes a daily verse, walk the selected translation's own
// chapter lengths. A stride coprime to the total avoids repeats within a cycle.
export function dailyReference(schema: BibleBook[], translation: string, day: number): BibleReference {
    const chapters = [...schema]
        .sort((a, b) => a.order - b.order)
        .flatMap((book) =>
            Object.entries(book.verses)
                .map(([chapter, count]) => ({ book, chapter: Number(chapter), count }))
                .filter(
                    ({ chapter, count }) =>
                        Number.isInteger(chapter) &&
                        chapter > 0 &&
                        chapter <= 200 &&
                        Number.isInteger(count) &&
                        count > 0 &&
                        count <= 200,
                ),
        );
    const total = chapters.reduce((sum, item) => sum + item.count, 0);
    if (!total) throw new DailyVerseError('noVerses');
    // 65537 is prime and larger than the verse count of any bundled translation.
    let index = (day * 65537) % total;
    for (const { book, chapter, count } of chapters) {
        if (index < count) {
            const verse = index + 1;
            return {
                translation,
                book: book.id,
                chapter,
                start: verse,
                end: verse,
                label: `${book.name} ${chapter},${verse}`,
            };
        }
        index -= count;
    }
    throw new DailyVerseError('dailyError');
}
