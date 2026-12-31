import i18n from 'i18next';
import { useEffect, useState } from 'react';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { show } from '@/routes/bible';

export type BibleTranslation = {
    translation: string;
    name: string;
    lang: string;
    font: string | null;
    direction: 'ltr' | 'rtl';
};

const fallbackTranslations: BibleTranslation[] = [
    { translation: 'sch_esword', name: 'Schlachter 1951', lang: 'de', font: null, direction: 'ltr' },
    { translation: 'bsb_esword', name: 'Berean Standard Bible', lang: 'en', font: null, direction: 'ltr' },
    { translation: 'fra_esword', name: 'Louis Segond 1910', lang: 'fr', font: null, direction: 'ltr' },
    { translation: 'sbl_esword', name: 'SBL Greek New Testament', lang: 'gr', font: 'greek', direction: 'ltr' },
    { translation: 'wlc_esword', name: 'Westminster Leningrad Codex', lang: 'hb', font: 'hebrew', direction: 'rtl' },
];

export function bibleTranslationName(id: string): string {
    return (cachedTranslations ?? fallbackTranslations).find((item) => item.translation === id)?.name ?? id;
}

let cachedTranslations: BibleTranslation[] | null = null;
let pendingTranslations: Promise<BibleTranslation[]> | null = null;

function loadTranslations(): Promise<BibleTranslation[]> {
    if (cachedTranslations) return Promise.resolve(cachedTranslations);
    if (!pendingTranslations) {
        pendingTranslations = fetch(show.url({ query: { kind: 'translations' } }), {
            signal: backgroundSignal(),
            headers: { Accept: 'application/json' },
        })
            .then((response) => {
                if (!response.ok) throw new Error(i18n.t('editor:translationsUnavailable'));
                return response.json();
            })
            .then((data: { translations?: BibleTranslation[] }) => {
                if (!Array.isArray(data.translations)) throw new Error(i18n.t('editor:invalidTranslations'));
                const translations = fallbackTranslations.map((fallback) => {
                    const metadata = data.translations?.find((item) => item.translation === fallback.translation);
                    return metadata && (metadata.direction === 'ltr' || metadata.direction === 'rtl')
                        ? metadata
                        : fallback;
                });
                cachedTranslations = translations;
                return translations;
            })
            .finally(() => {
                pendingTranslations = null;
            });
    }
    return pendingTranslations;
}

export function useBibleTranslations(enabled = true): BibleTranslation[] {
    const [translations, setTranslations] = useState(cachedTranslations ?? fallbackTranslations);
    useEffect(() => {
        if (!enabled) return;
        let active = true;
        void loadTranslations()
            .then((items) => {
                if (active) setTranslations(items);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [enabled]);
    return translations;
}
