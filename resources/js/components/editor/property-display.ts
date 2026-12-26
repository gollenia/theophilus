import { maxRepeaterRows, type RepeaterField } from '../views/table/repeater.ts';
import type { PropertyType } from '../views/table/types';

export function propertyModes(type?: PropertyType, multiple = false) {
    const modes = ['value', 'label', 'card'];
    if (type === 'catalog') modes.push('icon', 'details');
    if (type === 'catalog' && multiple) modes.push('list');
    if (type === 'repeater' || type === 'tags' || type === 'multi_select' || type === 'relation') modes.push('list');
    if (type === 'repeater') modes.push('table');
    return modes;
}

export function repeaterActions(
    type: PropertyType | undefined,
    mode: string,
    editable: boolean,
    settings: { allowAddRows?: unknown; allowEditRows?: unknown },
    count: number,
) {
    const active = editable && type === 'repeater' && (mode === 'list' || mode === 'table');
    const add = active && settings.allowAddRows === true && count < maxRepeaterRows;
    const edit = active && settings.allowEditRows === true && count > 0;
    return { add, edit, duplicate: add && edit };
}

export function propertyMode(type: PropertyType | undefined, display: unknown, multiple = false) {
    return typeof display === 'string' && propertyModes(type, multiple).includes(display) ? display : 'value';
}

// Store stable field keys only. Keep the block usable after schema changes.
export function blockFields(fields: RepeaterField[] = [], order?: unknown, hidden?: unknown) {
    const keys = new Map(fields.map((field) => [field.key, field]));
    const all: RepeaterField[] = [];
    if (Array.isArray(order))
        for (const key of order) {
            const field = keys.get(key);
            if (field) {
                all.push(field);
                keys.delete(key);
            }
        }
    all.push(...keys.values());
    const visible = all.filter((field) => !Array.isArray(hidden) || !hidden.includes(field.key));
    return { all, visible: visible.length ? visible : all };
}
