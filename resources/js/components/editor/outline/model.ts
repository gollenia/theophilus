import { colorPalette } from '../../../lib/color-palette.ts';

export const choices = {
    layout: ['outline', 'concentric', 'tree', 'diagram'],
    position: ['above', 'below'],
    grouping: ['indent', 'level'],
    direction: ['horizontal', 'vertical', 'radial'],
    spacing: ['normal', 'compact', 'roomy'],
    indentation: ['medium', 'small', 'large'],
    weight: ['bold', 'regular'],
} as const;
export type Setting = keyof typeof choices;
export type Options = { [K in Setting]: (typeof choices)[K][number] } & {
    lines: boolean;
    colors: Record<number, string>;
};

export function settings(value: unknown): Options {
    const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
    function read<K extends Setting>(key: K): Options[K] {
        return (choices[key].find((v) => v === raw[key]) ?? choices[key][0]) as Options[K];
    }
    const colors: Record<number, string> = {};
    if (raw.colors && typeof raw.colors === 'object')
        for (const [level, color] of Object.entries(raw.colors)) {
            if (typeof color === 'string' && Object.hasOwn(colorPalette, color)) colors[Number(level)] = color;
        }
    return {
        layout: read('layout'),
        position: read('position'),
        grouping: read('grouping'),
        direction: read('direction'),
        spacing: read('spacing'),
        indentation: read('indentation'),
        weight: read('weight'),
        lines: raw.lines !== false,
        colors,
    };
}

const palette = ['default', 'teal', 'amber', 'blue', 'violet', 'rose', 'green', 'orange', 'cyan', 'indigo'];
export function levelColor(options: Options, level: number) {
    return options.colors[level] ?? palette[(level - 1) % palette.length];
}

export type Entry = { id: string; level: number; marker: string; subtitle: string; title: string };
export type Branch = { id: string; data: Entry; children: Branch[] };
export const prefix = /^([ \t]*)(?:\[([^\]\n]*)\][ \t]*)?(?:\(([^)\n]*)\)[ \t]*)?/;
export function parseOutline(source: unknown): Entry[] {
    if (typeof source !== 'string') return [];
    return source.split(/\r?\n/).flatMap((line, index) => {
        if (!line.trim()) return [];
        const [start, indent, marker = '', subtitle = ''] = line.match(prefix) ?? ['', ''];
        const level = 1 + Math.ceil(indent.replaceAll('\t', '  ').length / 2);
        return [
            {
                id: String(index),
                level,
                marker: marker.trim(),
                subtitle: subtitle.trim(),
                title: line.slice(start.length).trim(),
            },
        ];
    });
}

export function branches(entries: Entry[], grouping: Options['grouping'], label: (level: number) => string) {
    const roots: Branch[] = [];
    const stack: Branch[] = [];
    const groups = new Map<number, Branch>();
    for (const entry of entries) {
        const node: Branch = { id: entry.id, data: entry, children: [] };
        if (grouping === 'level') {
            let group = groups.get(entry.level);
            if (!group) {
                const id = `level-${entry.level}`;
                group = {
                    id,
                    data: { id, level: entry.level, marker: '', subtitle: '', title: label(entry.level) },
                    children: [],
                };
                groups.set(entry.level, group);
                roots.push(group);
            }
            group.children.push(node);
        } else {
            while (stack.length && stack[stack.length - 1].data.level >= entry.level) stack.pop();
            (stack.at(-1)?.children ?? roots).push(node);
            stack.push(node);
        }
    }
    return grouping === 'level' ? roots.sort((a, b) => a.data.level - b.data.level) : roots;
}

export type Surface = { id: string; level: number; items: (Entry | Surface)[] };
// A run stays open while deeper runs are nested inside it.
export function surfaces(entries: Entry[]) {
    const root: Surface = { id: 'root', level: 0, items: [] };
    const stack = [root];
    for (const entry of entries) {
        while (stack[stack.length - 1].level > entry.level) stack.pop();
        let top = stack[stack.length - 1];
        if (top.level < entry.level) {
            const next: Surface = { id: `surface-${entry.id}`, level: entry.level, items: [] };
            top.items.push(next);
            stack.push(next);
            top = next;
        }
        top.items.push(entry);
    }
    return root.items;
}
