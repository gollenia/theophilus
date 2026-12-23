export const fieldTypes = ['text', 'number', 'boolean', 'date', 'select'] as const;
export type RepeaterField = {
    key: string;
    label: string;
    type: (typeof fieldTypes)[number];
    options?: string[];
};
export type RepeaterRow = Record<string, string | number | boolean | null>;

export function newField(): RepeaterField {
    return { key: `-${crypto.randomUUID().slice(0, 8)}`, label: '', type: 'text' };
}

export function readRows(text?: string | null): RepeaterRow[] {
    if (!text) return [];
    const rows = JSON.parse(text);
    return Array.isArray(rows) ? rows : [];
}

export function move<T>(items: T[], index: number, offset: number) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item);
    return next;
}
