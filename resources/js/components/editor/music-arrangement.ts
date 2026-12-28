import { MapMode, type Transaction } from '@codemirror/state';

export type Part = { id: string; kind: string; label: string; start: number; end: number };
export type Occurrence = { id: string; part: string };
export type Arrangement = { parts: Part[]; order: Occurrence[]; metadata: number[] };
export const occurrence = (part: string): Occurrence => ({ id: crypto.randomUUID(), part });
const short = new Map(Object.entries({ v: 'verse', c: 'chorus', b: 'bridge', t: 'tab', g: 'grid' }));

// Line numbers are zero-based in both the editor and PDF renderer. Keep an
// entire marked section together even when it contains multiple paragraphs.
export function scanSong(source: string) {
    const parts: Part[] = [],
        metadata: number[] = [],
        order: Occurrence[] = [],
        invalid: number[] = [];
    let open: Part | undefined, chorus: Part | undefined;
    for (const [index, raw] of source.split(/\r?\n/).entries()) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const tag = /^\{\s*([\w-]+)(?:\s*:\s*|\s+)?([^{}]*)\}$/.exec(line);
        const name = tag?.[1].toLowerCase() ?? '';
        const marker = /^(?:(start|end)_of_([\w-]+)|([se])o([vcbtg]))$/.exec(name);
        if (marker) {
            const kind = marker[2] ?? short.get(marker[4]) ?? '';
            if (marker[1] === 'start' || marker[3] === 's') {
                if (open) invalid.push(open.start + 1);
                open = { kind, label: tag?.[2].trim() ?? '', start: index, end: index, id: crypto.randomUUID() };
            } else if (open && open.kind === kind) {
                open.end = index;
                parts.push(open);
                order.push(occurrence(open.id));
                if (kind === 'chorus') chorus = open;
                open = undefined;
            } else invalid.push(index + 1);
        } else if (!open) {
            if (name === 'chorus') {
                if (chorus) order.push(occurrence(chorus.id));
                else invalid.push(index + 1);
            } else if (tag && !['comment', 'c', 'comment_italic', 'ci', 'comment_box', 'cb'].includes(name))
                metadata.push(index);
            else invalid.push(index + 1);
        }
    }
    if (open) invalid.push(open.start + 1);
    return { arrangement: { parts, order, metadata }, invalid };
}

export function readArrangement(value: unknown): Arrangement | null {
    if (!value || typeof value !== 'object') return null;
    const a = value as Arrangement;
    return Array.isArray(a.parts) &&
        Array.isArray(a.order) &&
        Array.isArray(a.metadata) &&
        a.parts.every(
            (p) =>
                p &&
                typeof p.id === 'string' &&
                typeof p.kind === 'string' &&
                typeof p.label === 'string' &&
                Number.isInteger(p.start) &&
                Number.isInteger(p.end),
        ) &&
        a.order.every((o) => o && typeof o.id === 'string' && typeof o.part === 'string') &&
        a.metadata.every(Number.isInteger)
        ? a
        : null;
}

export function arrangedSource(source: string, value: unknown) {
    const a = readArrangement(value);
    if (!a) return source;
    const lines = source.split(/\r?\n/);
    const parts = new Map(a.parts.map((p) => [p.id, p]));
    const blocks = [a.metadata.map((i) => lines[i]).join('\n')];
    let size = blocks[0].length;
    const cache = new Map<string, string>();
    for (const item of a.order) {
        const part = parts.get(item.part);
        if (!part || part.start < 0 || part.end >= lines.length || part.end <= part.start) continue;
        const body = cache.get(part.id) ?? lines.slice(part.start, part.end + 1).join('\n');
        cache.set(part.id, body);
        size += body.length + 2;
        if (size > 2_000_000) throw new Error('arrangement_too_large');
        blocks.push(body);
    }
    return blocks.filter(Boolean).join('\n\n');
}

// Only held in the local editor session, never saved to the document.
export type SongState = { arrangement: Arrangement | null; removed: Map<string, string> };
export function trackSong(previous: SongState, tr: Transaction): SongState {
    const old = previous.arrangement;
    if (!old || !tr.docChanged) return previous;
    const { arrangement: next } = scanSong(tr.newDoc.toString());
    const removed = new Map(previous.removed);
    const byLine = new Map(next.parts.map((p) => [p.start, p]));
    const used = new Set<string>();
    const missing: Part[] = [];
    for (const p of old.parts) {
        if (p.start >= 0 && p.end < tr.startState.doc.lines) {
            const first = tr.startState.doc.line(p.start + 1);
            const last = tr.startState.doc.line(p.end + 1);
            const from = tr.changes.mapPos(first.from + first.text.indexOf('{'), 1, MapMode.TrackAfter);
            const to = tr.changes.mapPos(last.to, -1, MapMode.TrackBefore);
            const match = from === null ? undefined : byLine.get(tr.newDoc.lineAt(from).number - 1);
            if (
                match &&
                match.kind === p.kind &&
                !used.has(match.id) &&
                to !== null &&
                match.end === tr.newDoc.lineAt(to).number - 1
            ) {
                match.id = p.id;
                used.add(p.id);
                continue;
            }
            removed.set(p.id, tr.startState.doc.sliceString(first.from, last.to));
        }
        missing.push({ ...p, start: -1, end: -1 });
    }
    // Recover a moved section only if there is exactly one candidate in both
    // directions. Identical sections must never silently swap identities.
    const candidates = new Map<string, Part[]>();
    for (const p of next.parts) {
        if (used.has(p.id)) continue;
        const text = tr.newDoc.sliceString(tr.newDoc.line(p.start + 1).from, tr.newDoc.line(p.end + 1).to);
        const group = candidates.get(text) ?? [];
        group.push(p);
        candidates.set(text, group);
    }
    const counts = new Map<string, number>();
    for (const text of removed.values()) counts.set(text, (counts.get(text) ?? 0) + 1);
    const referenced = new Set(old.order.map((o) => o.part));
    for (const p of missing) {
        const text = removed.get(p.id);
        const matches = text && candidates.get(text);
        if (text && matches && matches.length === 1 && counts.get(text) === 1) {
            matches[0].id = p.id;
            removed.delete(p.id);
        } else if (referenced.has(p.id)) next.parts.push(p);
        else removed.delete(p.id);
    }
    return { arrangement: { ...next, order: old.order }, removed };
}
