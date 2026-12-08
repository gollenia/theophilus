import type { BibleTranslation } from './bible-translations';

export function bibleTextSizeClass(translation: BibleTranslation | undefined): string | undefined {
    if (translation?.font === 'hebrew') return 'text-2xl';
    if (translation?.font === 'greek') return 'text-xl';
    return undefined;
}

export function bibleTextStyle(translation: BibleTranslation | undefined): {
    lang?: string;
    dir?: 'ltr' | 'rtl';
    fontFamily?: string;
} {
    if (!translation) return {};
    const lang = translation.lang === 'gr' ? 'grc' : translation.lang === 'hb' ? 'hbo' : translation.lang;
    const fontFamily =
        translation.font === 'hebrew'
            ? '"SBL Hebrew", "Noto Serif Hebrew", "Ezra SIL", serif'
            : translation.font === 'greek'
              ? '"SBL Greek", "Noto Serif", serif'
              : undefined;
    return { lang, dir: translation.direction, fontFamily };
}
