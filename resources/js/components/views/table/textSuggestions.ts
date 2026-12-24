import type { CollectionEntry } from './types';

// Build once per active editor, independently of the visible (filtered) rows.
export function columnTexts(entries: CollectionEntry[], propertyId: number, entryId: number) {
    const values = new Map<string, string>();
    for (const entry of entries) {
        if (entry.id === entryId) continue;
        const text = entry.property_values.find((value) => value.property_id === propertyId)?.value_text;
        if (!text?.trim() || /[\r\n]/.test(text)) continue;
        const key = text.toLowerCase();
        if (!values.has(key)) values.set(key, text);
    }
    return values;
}

export function textSuggestions(values: Map<string, string>, prefix: string) {
    const key = prefix.toLowerCase();
    if (!prefix.trim() || values.has(key)) return [];
    const matches: string[] = [];
    for (const [normalized, text] of values) {
        if (normalized.startsWith(key)) matches.push(text);
        if (matches.length === 5) break;
    }
    return matches;
}
