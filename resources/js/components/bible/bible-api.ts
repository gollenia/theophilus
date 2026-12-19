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
export async function request(query: Record<string, string | number>) {
    const response = await fetch(show.url({ query }), { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Bibelstelle konnte nicht geladen werden.');
    return response.json();
}

export async function fetchBibleVerses(reference: BibleReference): Promise<BibleVerse[]> {
    const data = await request({
        kind: 'verses',
        translation: reference.translation,
        book: reference.book,
        chapter: reference.chapter,
        start: reference.start,
        end: reference.end,
    });
    const verses: BibleVerse[] = data.verses ?? [];
    if (!verses.length || verses[0].verse !== reference.start || verses.at(-1)?.verse !== reference.end) {
        throw new Error('Der gewählte Versbereich ist in dieser Übersetzung nicht vollständig verfügbar.');
    }
    return verses;
}

export async function fetchBibleSchema(translation: string): Promise<BibleBook[]> {
    const data = await request({ kind: 'schema', translation });
    return data.schema ?? [];
}
