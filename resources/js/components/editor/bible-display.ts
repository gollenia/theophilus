import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import type { BibleDisplay, BibleVerse, Reference } from './plugins/bible-kit';

export async function setBibleDisplay(
    editor: PlateEditor,
    path: number[],
    reference: Reference,
    display: BibleDisplay,
    loadVerses: (reference: Reference) => Promise<BibleVerse[]>,
    isActive: () => boolean = () => true,
): Promise<[TElement, number[]] | undefined> {
    const pathRef = editor.api.pathRef(path);
    try {
        const verses = display === 'inline' ? await loadVerses(reference) : undefined;
        const currentPath = pathRef.current;
        const current = currentPath ? editor.api.node<TElement>(currentPath) : undefined;
        if (current?.[0].type !== 'bible_reference' || !isActive()) return;
        const latest = current[0] as Reference;
        if (
            latest.book !== reference.book ||
            latest.chapter !== reference.chapter ||
            latest.start !== reference.start ||
            latest.end !== reference.end ||
            latest.translation !== reference.translation
        ) {
            throw new Error('Die Bibelstelle wurde inzwischen geändert. Bitte versuche es erneut.');
        }
        editor.tf.setNodes({ display, ...(verses ? { verses } : {}) }, { at: current[1] });
        return editor.api.node<TElement>(current[1]);
    } finally {
        pathRef.unref();
    }
}
