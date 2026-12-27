import { type Catalog, enrichRow } from '../../catalogs/catalog.ts';
export const maxRepeaterRows = 500;
export const fieldTypes = ['catalog', 'text', 'number', 'boolean', 'date', 'select', 'formula'] as const;
export type RepeaterField = {
    key: string;
    label: string;
    type: (typeof fieldTypes)[number];
    options?: string[];
    expression?: string;
    unit?: string | null;
    variable_unit?: boolean;
    decimal_places?: number;
    instructions?: Arithmetic;
    catalog_id?: string;
    catalog?: Catalog;
    sources?: RepeaterField[];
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
    if (index < 0 || index >= items.length || index + offset < 0 || index + offset >= items.length) return items;
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item);
    return next;
}

export type Arithmetic = number | string | ['+' | '-' | '*' | '/', Arithmetic, Arithmetic];
export const previewModes = ['compact', 'first', 'last', 'avg', 'sum', 'min', 'max', 'count'] as const;
export type RepeaterPreview = {
    mode: (typeof previewModes)[number];
    field?: string;
    unit?: string | null;
    show_count?: boolean;
};

export function numericField(field: RepeaterField) {
    return field.type === 'number' || field.type === 'formula';
}

// Use the server's validated syntax tree for both persisted rows and unsaved input.
export function calculate(instructions: Arithmetic | undefined, row: RepeaterRow): number | null {
    if (instructions === undefined) return null;
    if (typeof instructions === 'number') return instructions;
    if (typeof instructions === 'string') {
        const value = row[instructions];
        return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
    }
    const [operator, a, b] = instructions;
    const left = calculate(a, row);
    const right = calculate(b, row);
    if (left === null || right === null) return null;
    let result: number;
    switch (operator) {
        case '+':
            result = left + right;
            break;
        case '-':
            result = left - right;
            break;
        case '*':
            result = left * right;
            break;
        case '/':
            result = left / right;
            break;
    }
    return Number.isFinite(result) ? result : null;
}

export function fieldValue(field: RepeaterField, row: RepeaterRow) {
    return field.type === 'formula' ? calculate(field.instructions, enrichRow(row, field.sources)) : row[field.key];
}

export function summarize(rows: RepeaterRow[], field: RepeaterField, mode: RepeaterPreview['mode']) {
    const values = rows.map((row) => fieldValue(field, row)).filter((v) => v != null && v !== '');
    if (!values.length) return null;
    if (mode === 'first') return values[0];
    if (mode === 'last') return values.at(-1);
    const numbers = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    return summarizeNumbers(numbers, mode);
}

export function summarizeNumbers(numbers: number[], mode: RepeaterPreview['mode']) {
    if (!numbers.length) return null;
    if (mode === 'max') return Math.max(...numbers);
    if (mode === 'min') return Math.min(...numbers);
    const sum = numbers.reduce((a, b) => a + b, 0);
    return mode === 'avg' ? sum / numbers.length : sum;
}

export function unitKey(field: RepeaterField) {
    return `_unit_${field.key}`;
}

export function fieldUnit(field: RepeaterField, row: RepeaterRow) {
    if (!field.variable_unit) return field.unit;
    const value = row[unitKey(field)];
    return typeof value === 'string' ? value.trim() : undefined;
}

export function previewUnit(rows: RepeaterRow[], field: RepeaterField, mode: RepeaterPreview['mode']) {
    if (!field.variable_unit) return field.unit;
    const filled = rows.filter((row) => row[field.key] != null && row[field.key] !== '');
    if (!filled.length) return;
    if (mode === 'first' || mode === 'last') return fieldUnit(field, filled[mode === 'first' ? 0 : filled.length - 1]);
    const units = new Set(filled.map((row) => fieldUnit(field, row)));
    return units.size === 1 ? fieldUnit(field, filled[0]) : undefined;
}

export function normalizeRow(fields: RepeaterField[], values: RepeaterRow): RepeaterRow {
    const row: RepeaterRow = {};
    for (const field of fields) {
        if (field.type === 'formula') continue;
        const value = values[field.key];
        if (value == null || String(value).trim() === '') continue;
        row[field.key] = field.type === 'number' ? Number(value) : value;
        if (field.type === 'number' && field.variable_unit) {
            const unit = fieldUnit(field, values);
            if (unit) row[unitKey(field)] = unit;
        }
    }
    return row;
}
